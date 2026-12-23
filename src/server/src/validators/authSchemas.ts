import { z } from "zod";
import { INVITABLE_ROLES } from "../types";
import { objectId } from "./common";

// Trim + lowercase first, THEN check it is a valid email (Zod 4: z.email() is a top-level schema)
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

const nameSchema = z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name is too long");

// bcrypt only uses the first 72 BYTES, so longer passwords would silently be truncated: reject them
export const newPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Password is too long (max 72 bytes)")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain at least one letter and one number");

// ---------- /api/auth ----------

// strictObject: unknown fields (e.g. "role", "organizationId") are REJECTED, not silently ignored
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
  rememberMe: z.boolean().default(false),
});

// Invitation-based signup. Email, organization and role come from the invitation, never the body.
export const registerSchema = z
  .strictObject({
    token: z.string().trim().min(20, "Invalid invitation").max(200, "Invalid invitation"),
    name: nameSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const invitationTokenParamSchema = z.object({
  token: z.string().trim().min(20).max(200),
});

export const updateProfileSchema = z.strictObject({ name: nameSchema });

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });

// ---------- /api/admin ----------

const orgName = z.string().trim().min(2, "Organization name must be at least 2 characters").max(120);

export const createOrganizationSchema = z.strictObject({
  name: orgName,
  contactEmail: emailSchema,
  // The first Client Admin who will receive the invitation
  adminEmail: emailSchema,
});

export const updateOrganizationSchema = z
  .strictObject({
    name: orgName.optional(),
    contactEmail: emailSchema.optional(),
    status: z.enum(["active", "inactive"]).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Provide at least one field to update");

export const adminInvitationSchema = z.strictObject({
  organizationId: objectId,
  email: emailSchema,
  role: z.enum(INVITABLE_ROLES),
});

export const listOrganizationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

// ---------- /api/client (team) ----------

export const teamInvitationSchema = z.strictObject({
  email: emailSchema,
  role: z.enum(INVITABLE_ROLES),
});

// The only thing that can be changed on another user's account: active or not.
// Roles are deliberately NOT editable through the API.
export const setUserActiveSchema = z.strictObject({ isActive: z.boolean() });

export const updateClientOrganizationSchema = z
  .strictObject({
    name: orgName.optional(),
    contactEmail: emailSchema.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Provide at least one field to update");
