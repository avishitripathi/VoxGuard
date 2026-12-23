import { User } from "../models";
import { env } from "../config/env";
import { hashPassword } from "./authService";
import { newPasswordSchema, emailSchema } from "../validators/authSchemas";

// Creates the first Super Admin from environment variables, ONLY if none exists yet.
// Safe to run on every start. Credentials are never hardcoded in the repository.
export async function ensureSuperAdmin(): Promise<"created" | "exists" | "skipped"> {
  if (await User.exists({ role: "super_admin" })) return "exists";
  if (!env.superAdminEmail || !env.superAdminPassword) {
    console.warn("No super admin exists and SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD are not set.");
    return "skipped";
  }

  const email = emailSchema.parse(env.superAdminEmail);
  const password = newPasswordSchema.parse(env.superAdminPassword); // same strength rules as everyone

  await User.create({
    name: env.superAdminName,
    email,
    passwordHash: await hashPassword(password),
    role: "super_admin",
    organizationId: null,
  });
  console.log(`Super admin created: ${email}`);
  return "created";
}
