import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import type { Response } from "express";
import { env } from "../config/env";

export const COOKIE_NAME = "voxguard_token";
const BCRYPT_COST = 12;

export const hashPassword = (plain: string) => bcrypt.hash(plain, BCRYPT_COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

// Compared against when the email is unknown, so "no such user" takes as long as "wrong password"
let dummyHash: string | null = null;
export async function getDummyHash(): Promise<string> {
  dummyHash ??= await bcrypt.hash("not-a-real-password", BCRYPT_COST);
  return dummyHash;
}

// ---------- JWT in an httpOnly cookie ----------

export interface TokenPayload {
  sub: string; // user id
  tv: number; // user.tokenVersion at the time of issue
}

const SHORT_SESSION_SECONDS = 8 * 60 * 60; // 8 hours
const LONG_SESSION_SECONDS = 7 * 24 * 60 * 60; // 7 days ("remember me")

export function issueSession(res: Response, user: { _id: unknown; tokenVersion: number }, remember: boolean) {
  const seconds = remember ? LONG_SESSION_SECONDS : SHORT_SESSION_SECONDS;
  const payload: TokenPayload = { sub: String(user._id), tv: user.tokenVersion };
  const token = jwt.sign(payload, env.jwtSecret, { algorithm: "HS256", expiresIn: seconds });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, // JavaScript in the page can never read it (blocks token theft via XSS)
    secure: env.isProd, // HTTPS only in production
    sameSite: "lax", // not sent on cross-site POSTs (CSRF protection)
    path: "/",
    // "Remember me" = persistent cookie; otherwise a browser-session cookie
    ...(remember ? { maxAge: seconds * 1000 } : {}),
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: env.isProd, sameSite: "lax", path: "/" });
}

export function readToken(token: string): TokenPayload | null {
  try {
    const p = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    if (typeof p === "object" && typeof p.sub === "string" && typeof p.tv === "number") {
      return { sub: p.sub, tv: p.tv };
    }
    return null;
  } catch {
    return null;
  }
}

// ---------- Invitation tokens ----------

// The raw token goes in the invite link and is shown once; only its SHA-256 hash is stored
export function newInvitationToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
