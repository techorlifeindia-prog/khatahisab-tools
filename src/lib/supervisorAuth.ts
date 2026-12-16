// [TL-SUP-B-LIB: Supervisor Staff Auth & Password Hashing]
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

export const STAFF_COLLECTION = "supervisor_accounts";

export interface SupervisorAccountDoc {
  username: string;
  name: string;
  ownerEmail: string;
  passwordHash: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function normalizeStaffUsername(raw: string): string {
  return raw.toLowerCase().trim().replace(/\s+/g, "");
}

export function hashStaffPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyStaffPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actual = scryptSync(password, salt, 32);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
