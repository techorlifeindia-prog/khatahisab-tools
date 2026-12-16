// [TL-ADMIN-B-LIB: Signed Short-Lived Admin Impersonation Token]
import { createHmac, timingSafeEqual } from "crypto";

interface ImpersonatePayload {
  adminEmail: string;
  targetEmail: string;
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPER_ADMIN_PASSWORD ||
    "khatahisab-impersonate-dev-secret"
  );
}

export function signImpersonateToken(adminEmail: string, targetEmail: string): string {
  const payload: ImpersonatePayload = {
    adminEmail: adminEmail.toLowerCase().trim(),
    targetEmail: targetEmail.toLowerCase().trim(),
    exp: Date.now() + 5 * 60 * 1000,
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyImpersonateToken(token: string): ImpersonatePayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as ImpersonatePayload;
    if (!parsed.adminEmail || !parsed.targetEmail || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
