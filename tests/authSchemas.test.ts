import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loginSchema,
  registerSchema,
  newPasswordSchema,
  createOrganizationSchema,
  setUserActiveSchema,
} from "../src/server/src/validators/authSchemas";

test("login: email is trimmed and lowercased before validation", () => {
  const r = loginSchema.parse({ email: "  Alice@Example.COM ", password: "x" });
  assert.equal(r.email, "alice@example.com");
  assert.equal(r.rememberMe, false);
});

test("login: invalid email rejected", () => {
  assert.equal(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success, false);
});

test("login: unknown fields such as role are REJECTED, not ignored", () => {
  assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "x", role: "super_admin" }).success, false);
});

test("password policy: length, letter+number, and bcrypt 72-byte limit", () => {
  assert.equal(newPasswordSchema.safeParse("short1").success, false);
  assert.equal(newPasswordSchema.safeParse("onlyletterslong").success, false);
  assert.equal(newPasswordSchema.safeParse("1234567890123").success, false);
  assert.equal(newPasswordSchema.safeParse("Str0ngPassw0rd").success, true);
  assert.equal(newPasswordSchema.safeParse("a1" + "x".repeat(80)).success, false);
});

test("register: mismatched confirmation is reported on confirmPassword", () => {
  const r = registerSchema.safeParse({ token: "t".repeat(30), name: "Alice", password: "Str0ngPassw0rd", confirmPassword: "Different1234" });
  assert.equal(r.success, false);
  if (!r.success) assert.deepEqual(r.error.issues[0].path, ["confirmPassword"]);
});

test("register: client cannot supply role, email or organizationId", () => {
  const base = { token: "t".repeat(30), name: "Alice", password: "Str0ngPassw0rd", confirmPassword: "Str0ngPassw0rd" };
  assert.equal(registerSchema.safeParse(base).success, true);
  for (const extra of [{ role: "super_admin" }, { email: "a@b.co" }, { organizationId: "a".repeat(24) }]) {
    assert.equal(registerSchema.safeParse({ ...base, ...extra }).success, false);
  }
});

test("organization and user-status schemas are strict", () => {
  assert.equal(createOrganizationSchema.safeParse({ name: "Acme", contactEmail: "a@acme.co", adminEmail: "b@acme.co" }).success, true);
  assert.equal(createOrganizationSchema.safeParse({ name: "Acme", contactEmail: "a@acme.co", adminEmail: "b@acme.co", status: "active" }).success, false);
  assert.equal(setUserActiveSchema.safeParse({ isActive: false, role: "super_admin" }).success, false);
});
