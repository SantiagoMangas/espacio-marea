import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "gym_admin";

function token() {
  const secret = process.env.ADMIN_SECRET ?? "";
  return createHmac("sha256", secret).update("admin").digest("hex");
}

export function checkPassword(pw: string) {
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (!expected || pw.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(pw), Buffer.from(expected));
}

export async function setAdminCookie() {
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearAdminCookie() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  if (!process.env.ADMIN_SECRET) return false;
  const v = (await cookies()).get(COOKIE)?.value ?? "";
  const t = token();
  return v.length === t.length && timingSafeEqual(Buffer.from(v), Buffer.from(t));
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/login");
}

// Rate limit simple en memoria (suficiente para un gimnasio de barrio).
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max = 10, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > max;
}
