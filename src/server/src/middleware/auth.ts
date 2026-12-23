import type { Request, RequestHandler } from "express";
import { Types } from "mongoose";
import { AppError } from "./errorHandler";
import { Organization, User } from "../models";
import { COOKIE_NAME, readToken } from "../services/authService";
import { env } from "../config/env";
import type { AuthContext } from "../types/auth";
import type { UserRole } from "../types";

// Verifies the cookie, then re-checks the user and organization in the DATABASE on every request.
// So deactivating a user/organization or changing a password takes effect immediately.
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const raw = req.cookies?.[COOKIE_NAME];
  const payload = typeof raw === "string" ? readToken(raw) : null;
  if (!payload || !Types.ObjectId.isValid(payload.sub)) throw new AppError(401, "Authentication required");

  const user = await User.findById(payload.sub).lean();
  if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
    throw new AppError(401, "Session expired. Please sign in again.");
  }
  if (user.organizationId) {
    const org = await Organization.findById(user.organizationId).select("status").lean();
    if (!org || org.status !== "active") throw new AppError(403, "Your organization is inactive");
  }

  req.auth = {
    userId: String(user._id),
    role: user.role,
    organizationId: user.organizationId ? String(user.organizationId) : null,
    name: user.name,
    email: user.email,
  };
  next();
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    const auth = getAuth(req);
    if (!roles.includes(auth.role)) throw new AppError(403, "You do not have permission to do this");
    next();
  };

export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new AppError(401, "Authentication required");
  return req.auth;
}

// CSRF defence in depth (on top of SameSite=Lax): browsers always send Origin on cross-site
// writes, so a write from an unknown origin is rejected. Non-browser clients send no Origin.
export const checkOrigin: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (origin && !env.clientOrigins.includes(origin)) throw new AppError(403, "Request origin not allowed");
  next();
};

// Small set of safe response headers for a JSON API
export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store"); // API responses contain private data
  next();
};
