import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import type { UserRole } from "@prisma/client";

import { SESSION_COOKIE_NAME, sessionCookieOptions } from "@/lib/session-cookie";

const COOKIE_NAME = SESSION_COOKIE_NAME;

export { SESSION_COOKIE_NAME, sessionCookieOptions };

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  personId: string | null;
};

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET غير مُعرّف");
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({
    id: user.id,
    email: user.email,
    role: user.role,
    personId: user.personId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      id: String(payload.id),
      email: String(payload.email),
      role: payload.role as UserRole,
      personId: payload.personId ? String(payload.personId) : null,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, sessionCookieOptions());
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function canManageAll(role: UserRole) {
  return role === "SUPER_ADMIN";
}

export function canModerate(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "MODERATOR";
}

export function canEditFamily(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "MODERATOR" || role === "FAMILY_MEMBER";
}