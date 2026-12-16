import NextAuth, { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getMongoClient } from '@/lib/mongodb';
import { getUserProStatus, isAdminEmail } from '@/lib/proPlanStore';
import { verifyImpersonateToken } from '@/lib/impersonateToken';
import {
  normalizeStaffUsername,
  STAFF_COLLECTION,
  SupervisorAccountDoc,
  verifyStaffPassword,
} from '@/lib/supervisorAuth';

interface AuthUserExtra {
  role?: "admin" | "owner" | "supervisor";
  ownerEmail?: string;
  impersonatedBy?: string;
}

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' as const },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
          scope: "openid email profile https://www.googleapis.com/auth/business.manage"
        }
      }
    }),
    CredentialsProvider({
      name: 'Account Login',
      credentials: {
        email: { label: "Email or Staff ID", type: "text", placeholder: "you@example.com or staff_id" },
        password: { label: "Password", type: "password" },
        impersonateToken: { label: "Impersonate Token", type: "text" }
      },
      async authorize(credentials) {
        const impToken = credentials?.impersonateToken || "";
        if (impToken) {
          const payload = verifyImpersonateToken(impToken);
          if (!payload || !isAdminEmail(payload.adminEmail)) {
            return null;
          }
          if (payload.targetEmail === payload.adminEmail) {
            return {
              id: "super-admin",
              name: "Super Admin",
              email: payload.adminEmail,
              role: "admin" as const,
            };
          }
          let targetName = payload.targetEmail;
          if (process.env.MONGODB_URI) {
            const client = await getMongoClient();
            const doc = await client.db().collection("users").findOne({ email: payload.targetEmail });
            if (doc?.name && typeof doc.name === "string") targetName = doc.name;
          }
          return {
            id: `imp:${payload.targetEmail}`,
            name: targetName,
            email: payload.targetEmail,
            role: "owner" as const,
            impersonatedBy: payload.adminEmail,
          };
        }

        const email = normalizeStaffUsername(credentials?.email || "");
        const password = credentials?.password || "";
        const adminPassword = process.env.SUPER_ADMIN_PASSWORD || "Admin@123";

        if (email === "techorlifeindia@gmail.com" && password === adminPassword) {
          return {
            id: "super-admin",
            name: "Super Admin",
            email: "techorlifeindia@gmail.com",
            role: "admin" as const,
          };
        }

        if (!email || !password || !process.env.MONGODB_URI) {
          return null;
        }

        try {
          const client = await getMongoClient();
          const db = client.db();
          const staff = await db
            .collection<SupervisorAccountDoc>(STAFF_COLLECTION)
            .findOne({ username: email, active: true });
          if (!staff || !verifyStaffPassword(password, staff.passwordHash)) {
            return null;
          }
          const ownerPro = await getUserProStatus(staff.ownerEmail);
          if (!ownerPro.isPro) {
            return null;
          }
          return {
            id: staff._id.toString(),
            name: staff.name,
            email: staff.username,
            role: "supervisor" as const,
            ownerEmail: staff.ownerEmail,
          };
        } catch {
          return null;
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, account, user }) {
      if (account) {
        token.accessToken = account.access_token;
      }
      if (user) {
        const extra = user as AuthUserExtra;
        token.email = user.email;
        token.name = user.name;
        token.role = extra.role ?? "owner";
        token.ownerEmail = extra.ownerEmail;
        token.impersonatedBy = extra.impersonatedBy;
      }
      return token;
    },
    async session({ session, token }) {
      (session as { accessToken?: unknown }).accessToken = token.accessToken;
      if (token && session.user) {
        const userWithRole = session.user as typeof session.user & AuthUserExtra;
        userWithRole.email = token.email as string;
        userWithRole.name = token.name as string;
        userWithRole.role = (token.role as AuthUserExtra["role"]) ?? "owner";
        if (typeof token.ownerEmail === "string") {
          userWithRole.ownerEmail = token.ownerEmail;
        }
        if (typeof token.impersonatedBy === "string") {
          userWithRole.impersonatedBy = token.impersonatedBy;
        }
      }
      return session;
    }
  },
  pages: {
    signIn: '/login',
  }
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
