// Integration tests against a REAL MongoDB (throwaway database, dropped afterwards).
// Start MongoDB, then run `npm test` in src/server. Set MONGODB_URI_TEST to use a non-default server.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import {
  Browser,
  STRONG_PASSWORD,
  SUPER_ADMIN,
  startTestServer,
  stopTestServer,
  tokenFromInviteUrl,
  type TestContext,
} from "./support/testServer";

const callBody = (callId: string, agentSays: string, extra: object = {}) => ({
  callId,
  customerId: "CUST-1",
  agentId: "AGENT-1",
  messages: [
    { role: "customer", content: "Can you guarantee my loan approval?" },
    { role: "agent", content: agentSays },
  ],
  ...extra,
});
const GUARANTEE = "Yes, your loan is guaranteed. You will definitely receive the money.";
const SAFE_TEXT = "You generally need identity proof, address proof and income documents. Approval depends on verification.";

let ctx: TestContext | null = null;
let ownerB: Browser, orgAId: string, orgBId: string;
let adminA: Browser, adminB: Browser, memberA: Browser, owner: Browser;

// Creates an organization through the real admin API and completes signup through the real invitation flow
async function onboardOrg(name: string, adminEmail: string) {
  const created = await owner.post("/api/admin/organizations", { name, contactEmail: adminEmail, adminEmail });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const token = tokenFromInviteUrl(created.body.data.invitation.inviteUrl);
  const browser = new Browser(ctx!.baseUrl);
  const reg = await browser.post("/api/auth/register", { token, name: `${name} Admin`, password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  return { browser, orgId: created.body.data.organization._id as string };
}

before(async () => {
  ctx = await startTestServer();
  if (!ctx) return;
  owner = new Browser(ctx.baseUrl);
  assert.equal((await owner.login(SUPER_ADMIN.email, SUPER_ADMIN.password)).status, 200);
  ({ browser: adminA, orgId: orgAId } = await onboardOrg("Org A", "admin@a.test"));
  ({ browser: adminB, orgId: orgBId } = await onboardOrg("Org B", "admin@b.test"));
  // Org A also gets a read-only member, through the client team-invite flow
  const inv = await adminA.post("/api/client/team/invitations", { email: "member@a.test", role: "client_member" });
  memberA = new Browser(ctx.baseUrl);
  await memberA.post("/api/auth/register", { token: tokenFromInviteUrl(inv.body.data.inviteUrl), name: "Member A", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD });
  ownerB = new Browser(ctx.baseUrl);
});

after(async () => {
  if (ctx) await stopTestServer(ctx);
});

const guard = (name: string, fn: () => Promise<void>) =>
  test(name, async (t) => {
    if (!ctx) return t.skip("MongoDB not reachable (set MONGODB_URI_TEST)");
    await fn();
  });

describe("authentication", () => {
  guard("passwords are stored as bcrypt hashes, never plain text", async () => {
    const user = await ctx!.models.User.findOne({ email: "admin@a.test" }).select("+passwordHash").lean();
    assert.ok(user!.passwordHash.startsWith("$2"));
    assert.notEqual(user!.passwordHash, STRONG_PASSWORD);
  });

  guard("successful login sets an httpOnly cookie and never returns the password hash", async () => {
    const b = new Browser(ctx!.baseUrl);
    const r = await b.login("admin@a.test", STRONG_PASSWORD);
    assert.equal(r.status, 200);
    assert.match(r.setCookie[0], /HttpOnly/i);
    assert.match(r.setCookie[0], /SameSite=Lax/i);
    assert.equal(r.body.data.role, "client_admin");
    assert.equal(JSON.stringify(r.body).includes("passwordHash"), false);
    assert.equal((await b.get("/api/auth/me")).body.data.email, "admin@a.test");
  });

  guard("wrong password and unknown email give the SAME generic error", async () => {
    const b = new Browser(ctx!.baseUrl);
    const wrong = await b.login("admin@a.test", "WrongPassw0rd1");
    const unknown = await b.login("nobody@nowhere.test", "WrongPassw0rd1");
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.message, unknown.body.message);
  });

  guard("account locks after repeated failures", async () => {
    const b = new Browser(ctx!.baseUrl);
    for (let i = 0; i < 5; i++) await b.login("member@a.test", "WrongPassw0rd1");
    const locked = await b.login("member@a.test", STRONG_PASSWORD); // even the right password
    assert.equal(locked.status, 429);
    await ctx!.models.User.updateOne({ email: "member@a.test" }, { $set: { lockUntil: null, failedLoginCount: 0 } });
  });

  guard("logout clears the session", async () => {
    const b = new Browser(ctx!.baseUrl);
    await b.login("admin@a.test", STRONG_PASSWORD);
    await b.post("/api/auth/logout");
    assert.equal((await b.get("/api/auth/me")).status, 401);
  });

  guard("a tampered or garbage cookie is rejected", async () => {
    const b = new Browser(ctx!.baseUrl);
    b.cookie = "voxguard_token=not.a.real.jwt";
    assert.equal((await b.get("/api/calls")).status, 401);
  });

  guard("changing the password signs out other sessions", async () => {
    const one = new Browser(ctx!.baseUrl);
    const two = new Browser(ctx!.baseUrl);
    await one.login("member@a.test", STRONG_PASSWORD);
    await two.login("member@a.test", STRONG_PASSWORD);
    const r = await one.post("/api/auth/change-password", { currentPassword: STRONG_PASSWORD, newPassword: "NewPassw0rd123", confirmPassword: "NewPassw0rd123" });
    assert.equal(r.status, 200);
    assert.equal((await one.get("/api/auth/me")).status, 200); // this device stays signed in
    assert.equal((await two.get("/api/auth/me")).status, 401); // the other one does not
    await memberA.login("member@a.test", "NewPassw0rd123");
  });
});

describe("invitation-based registration", () => {
  guard("there is no open signup: registering without a valid token fails", async () => {
    const b = new Browser(ctx!.baseUrl);
    const r = await b.post("/api/auth/register", { token: "x".repeat(43), name: "Eve", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD });
    assert.equal(r.status, 400);
  });

  guard("an invitation works once; reuse is rejected", async () => {
    const inv = await adminA.post("/api/client/team/invitations", { email: "once@a.test", role: "client_member" });
    const token = tokenFromInviteUrl(inv.body.data.inviteUrl);
    const body = { token, name: "Once", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD };
    assert.equal((await new Browser(ctx!.baseUrl).post("/api/auth/register", body)).status, 201);
    assert.equal((await new Browser(ctx!.baseUrl).post("/api/auth/register", body)).status, 400);
  });

  guard("an expired invitation is rejected", async () => {
    const inv = await adminA.post("/api/client/team/invitations", { email: "late@a.test", role: "client_member" });
    await ctx!.models.Invitation.updateOne({ email: "late@a.test" }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const b = new Browser(ctx!.baseUrl);
    const token = tokenFromInviteUrl(inv.body.data.inviteUrl);
    assert.equal((await b.get(`/api/auth/invitations/${token}`)).status, 404);
    assert.equal((await b.post("/api/auth/register", { token, name: "Late", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD })).status, 400);
  });

  guard("only the token HASH is stored", async () => {
    const inv = await adminA.post("/api/client/team/invitations", { email: "hash@a.test", role: "client_member" });
    const token = tokenFromInviteUrl(inv.body.data.inviteUrl);
    const stored = await ctx!.models.Invitation.findOne({ email: "hash@a.test" }).lean();
    assert.notEqual(stored!.tokenHash, token);
    assert.equal(JSON.stringify(stored).includes(token), false);
  });

  guard("the role comes from the invitation: a client cannot pick super_admin", async () => {
    const inv = await adminA.post("/api/client/team/invitations", { email: "sneaky@a.test", role: "client_member" });
    const r = await new Browser(ctx!.baseUrl).post("/api/auth/register", { token: tokenFromInviteUrl(inv.body.data.inviteUrl), name: "Sneaky", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD, role: "super_admin" });
    assert.equal(r.status, 400);
    assert.equal((await adminA.post("/api/client/team/invitations", { email: "x@a.test", role: "super_admin" })).status, 400);
  });

  guard("the signup page can read invitation details (email + organization pre-filled)", async () => {
    const inv = await adminA.post("/api/client/team/invitations", { email: "prefill@a.test", role: "client_member" });
    const r = await new Browser(ctx!.baseUrl).get(`/api/auth/invitations/${tokenFromInviteUrl(inv.body.data.inviteUrl)}`);
    assert.equal(r.body.data.email, "prefill@a.test");
    assert.equal(r.body.data.organizationName, "Org A");
  });
});

describe("role-based access control", () => {
  guard("unauthenticated requests to protected routes get 401", async () => {
    const b = new Browser(ctx!.baseUrl);
    for (const p of ["/api/calls", "/api/violations", "/api/policies", "/api/dashboard/stats", "/api/admin/organizations", "/api/client/team"]) {
      assert.equal((await b.get(p)).status, 401, p);
    }
    assert.equal((await b.get("/api/health")).status, 200); // health stays public
  });

  guard("client users cannot reach any super-admin endpoint", async () => {
    for (const b of [adminA, memberA]) {
      assert.equal((await b.get("/api/admin/organizations")).status, 403);
      assert.equal((await b.post("/api/admin/organizations", { name: "Evil", contactEmail: "e@e.co", adminEmail: "e@e.co" })).status, 403);
      assert.equal((await b.post("/api/admin/invitations", { organizationId: orgBId, email: "e@e.co", role: "client_admin" })).status, 403);
    }
  });

  guard("super admin cannot be created or impersonated through client endpoints", async () => {
    assert.equal((await owner.get("/api/client/team")).status, 403);
  });

  guard("client_member is read-only: no team management, no org edit, no review, no policy change", async () => {
    assert.equal((await memberA.get("/api/client/team")).status, 403);
    assert.equal((await memberA.patch("/api/client/organization", { name: "Hacked" })).status, 403);
    assert.equal((await memberA.get("/api/client/organization")).status, 200);
    const policies = await memberA.get("/api/policies");
    assert.equal(policies.status, 200);
    assert.equal((await memberA.patch(`/api/policies/${policies.body.data[0]._id}`, { enabled: false })).status, 403);
  });

  guard("client_admin cannot change policies either (global, super admin only)", async () => {
    const policies = await adminA.get("/api/policies");
    assert.equal((await adminA.patch(`/api/policies/${policies.body.data[0]._id}`, { enabled: false })).status, 403);
  });

  guard("super admin can toggle a policy", async () => {
    const policies = await owner.get("/api/policies");
    const p = policies.body.data[0];
    assert.equal((await owner.patch(`/api/policies/${p._id}`, { enabled: false })).status, 200);
    assert.equal((await owner.patch(`/api/policies/${p._id}`, { enabled: true })).status, 200);
  });

  guard("a write from an unknown browser origin is rejected (CSRF defence)", async () => {
    const b = new Browser(ctx!.baseUrl);
    const r = await b.post("/api/auth/login", { email: "admin@a.test", password: STRONG_PASSWORD }, { Origin: "https://evil.example" });
    assert.equal(r.status, 403);
  });
});

describe("multi-tenant data isolation", () => {
  guard("two organizations can use the same call ID without clashing", async () => {
    const a = await adminA.post("/api/calls", callBody("SAME-1", GUARANTEE));
    const b = await adminB.post("/api/calls", callBody("SAME-1", SAFE_TEXT));
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal((await adminA.get("/api/calls/SAME-1")).body.data.messages[1].content, GUARANTEE);
    assert.equal((await adminB.get("/api/calls/SAME-1")).body.data.messages[1].content, SAFE_TEXT);
  });

  guard("each client only lists their own calls and violations", async () => {
    await adminA.post("/api/calls", callBody("A-ONLY", GUARANTEE));
    await adminB.post("/api/calls", callBody("B-ONLY", GUARANTEE));
    const a = await adminA.get("/api/calls?limit=100");
    const b = await adminB.get("/api/calls?limit=100");
    const idsA = a.body.data.map((c: any) => c.callId);
    const idsB = b.body.data.map((c: any) => c.callId);
    assert.ok(idsA.includes("A-ONLY") && !idsA.includes("B-ONLY"));
    assert.ok(idsB.includes("B-ONLY") && !idsB.includes("A-ONLY"));
    for (const v of (await adminA.get("/api/violations?limit=100")).body.data) assert.equal(v.organizationId, orgAId);
    for (const v of (await adminB.get("/api/violations?limit=100")).body.data) assert.equal(v.organizationId, orgBId);
  });

  guard("a client cannot read another organization's call, by ID or by organizationId", async () => {
    assert.equal((await adminA.get("/api/calls/B-ONLY")).status, 404);
    assert.equal((await adminA.get(`/api/calls/B-ONLY?organizationId=${orgBId}`)).status, 403);
    assert.equal((await adminA.get(`/api/calls?organizationId=${orgBId}`)).status, 403);
    assert.equal((await adminA.get(`/api/violations?organizationId=${orgBId}`)).status, 403);
    assert.equal((await adminA.get(`/api/dashboard/stats?organizationId=${orgBId}`)).status, 403);
  });

  guard("a client cannot submit a call into another organization", async () => {
    const r = await adminA.post("/api/calls", callBody("SMUGGLE-1", SAFE_TEXT, { organizationId: orgBId }));
    assert.equal(r.status, 403);
    assert.equal(await ctx!.models.Call.countDocuments({ callId: "SMUGGLE-1" }), 0);
  });

  guard("a client cannot read or review another organization's violation", async () => {
    const bViolation = (await adminB.get("/api/violations?callId=B-ONLY")).body.data[0];
    assert.ok(bViolation, "expected the rule engine to flag B-ONLY");
    assert.equal((await adminA.get(`/api/violations/${bViolation._id}`)).status, 404);
    assert.equal((await adminA.patch(`/api/violations/${bViolation._id}/review`, { reviewStatus: "dismissed" })).status, 404);
    const still = await ctx!.models.Violation.findById(bViolation._id).lean();
    assert.notEqual(still!.reviewStatus, "dismissed");
  });

  guard("a client cannot deactivate or see users of another organization", async () => {
    const bAdmin = await ctx!.models.User.findOne({ email: "admin@b.test" }).lean();
    assert.equal((await adminA.patch(`/api/client/team/users/${bAdmin!._id}`, { isActive: false })).status, 404);
    const team = await adminA.get("/api/client/team");
    assert.equal(team.body.data.users.some((u: any) => u.email.endsWith("@b.test")), false);
  });

  guard("dashboard numbers are per organization; super admin sees everything", async () => {
    const a = (await adminA.get("/api/dashboard/stats")).body.data;
    const b = (await adminB.get("/api/dashboard/stats")).body.data;
    const all = (await owner.get("/api/dashboard/stats")).body.data;
    assert.equal(a.totalCalls, await ctx!.models.Call.countDocuments({ organizationId: orgAId }));
    assert.equal(b.totalCalls, await ctx!.models.Call.countDocuments({ organizationId: orgBId }));
    assert.equal(all.totalCalls, await ctx!.models.Call.countDocuments());
    assert.ok(all.totalCalls >= a.totalCalls + b.totalCalls);
  });

  guard("super admin can view every organization's calls and filter by one", async () => {
    const all = await owner.get("/api/calls?limit=100");
    assert.ok(all.body.data.some((c: any) => c.organizationName === "Org A"));
    assert.ok(all.body.data.some((c: any) => c.organizationName === "Org B"));
    const onlyB = await owner.get(`/api/calls?limit=100&organizationId=${orgBId}`);
    assert.ok(onlyB.body.data.every((c: any) => c.organizationId === orgBId));
    // SAME-1 exists in both orgs, so super admin must say which one
    assert.equal((await owner.get("/api/calls/SAME-1")).status, 400);
    assert.equal((await owner.get(`/api/calls/SAME-1?organizationId=${orgAId}`)).status, 200);
  });

  guard("an organization cannot be hijacked through the invitation endpoint either", async () => {
    // client_admin invitations always target the caller's own organization
    const inv = await adminA.post("/api/client/team/invitations", { email: "own@a.test", role: "client_member", organizationId: orgBId });
    assert.equal(inv.status, 400); // strict schema rejects the extra field
    const ok = await adminA.post("/api/client/team/invitations", { email: "own@a.test", role: "client_member" });
    const stored = await ctx!.models.Invitation.findOne({ email: "own@a.test" }).lean();
    assert.equal(String(stored!.organizationId), orgAId);
    assert.equal(ok.status, 201);
  });
});

describe("account and organization lifecycle", () => {
  guard("deactivating a user ends their session immediately", async () => {
    const inv = await adminB.post("/api/client/team/invitations", { email: "temp@b.test", role: "client_member" });
    const temp = new Browser(ctx!.baseUrl);
    await temp.post("/api/auth/register", { token: tokenFromInviteUrl(inv.body.data.inviteUrl), name: "Temp", password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD });
    assert.equal((await temp.get("/api/calls")).status, 200);
    const user = await ctx!.models.User.findOne({ email: "temp@b.test" }).lean();
    assert.equal((await adminB.patch(`/api/client/team/users/${user!._id}`, { isActive: false })).status, 200);
    assert.equal((await temp.get("/api/calls")).status, 401);
    assert.equal((await new Browser(ctx!.baseUrl).login("temp@b.test", STRONG_PASSWORD)).status, 401);
  });

  guard("deactivating an organization blocks its users, reactivating restores access", async () => {
    const { browser, orgId } = await onboardOrg("Org Temp", "admin@temp.test");
    assert.equal((await browser.get("/api/calls")).status, 200);
    assert.equal((await owner.patch(`/api/admin/organizations/${orgId}`, { status: "inactive" })).status, 200);
    assert.equal((await browser.get("/api/calls")).status, 403);
    assert.equal((await new Browser(ctx!.baseUrl).login("admin@temp.test", STRONG_PASSWORD)).status, 401);
    await owner.patch(`/api/admin/organizations/${orgId}`, { status: "active" });
    assert.equal((await browser.get("/api/calls")).status, 200);
  });

  guard("duplicate organization names are rejected (case-insensitive)", async () => {
    const r = await owner.post("/api/admin/organizations", { name: "org a", contactEmail: "x@x.test", adminEmail: "x@x.test" });
    assert.equal(r.status, 409);
  });
});

describe("existing call-analysis behaviour still works behind authentication", () => {
  guard("a false guarantee is detected by the rule engine and saved with evidence and evaluator", async () => {
    const r = await adminA.post("/api/calls", callBody("ANALYSIS-1", GUARANTEE));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.status, "violation");
    const v = (await adminA.get("/api/violations?callId=ANALYSIS-1")).body.data;
    assert.ok(v.length >= 1);
    assert.equal(v[0].category, "false_guarantees");
    assert.equal(v[0].evaluatorType, "rule_engine");
    assert.ok(v[0].evidence.length > 0);
  });

  guard("INVARIANT: with Gemini unavailable a clean call is NEVER marked safe", async () => {
    const r = await adminA.post("/api/calls", callBody("ANALYSIS-2", SAFE_TEXT));
    assert.equal(r.body.data.status, "needs_review");
    assert.equal(r.body.data.aiStatus, "failed");
  });

  guard("duplicate submission inside one organization creates no second record", async () => {
    await adminA.post("/api/calls", callBody("DUP-1", SAFE_TEXT));
    const again = await adminA.post("/api/calls", callBody("DUP-1", SAFE_TEXT));
    assert.equal(again.status, 200);
    assert.equal(again.body.duplicate, true);
    assert.equal(await ctx!.models.Call.countDocuments({ organizationId: orgAId, callId: "DUP-1" }), 1);
    const different = await adminA.post("/api/calls", callBody("DUP-1", GUARANTEE));
    assert.equal(different.status, 409);
  });

  guard("clients cannot set status or aiStatus on submission", async () => {
    const r = await adminA.post("/api/calls", callBody("STATUS-1", SAFE_TEXT, { status: "safe", aiStatus: "completed" }));
    assert.notEqual(r.body.data.status, "safe");
  });

  guard("client_member can submit calls (into their own organization)", async () => {
    const r = await memberA.post("/api/calls", callBody("MEMBER-1", SAFE_TEXT));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.organizationId, orgAId);
  });

  guard("super admin must choose an organization when submitting a call", async () => {
    assert.equal((await owner.post("/api/calls", callBody("OWNER-1", SAFE_TEXT))).status, 400);
    const r = await owner.post("/api/calls", callBody("OWNER-1", SAFE_TEXT, { organizationId: orgBId }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.organizationId, orgBId);
  });

  guard("client_admin can review a violation, and the review is audit-logged", async () => {
    const v = (await adminA.get("/api/violations?callId=ANALYSIS-1")).body.data[0];
    const r = await adminA.patch(`/api/violations/${v._id}/review`, { reviewStatus: "reviewed" });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.reviewStatus, "reviewed");
    assert.ok(await ctx!.models.AuditLog.exists({ action: "violation.reviewed", entityId: v._id }));
    // members cannot
    assert.equal((await memberA.patch(`/api/violations/${v._id}/review`, { reviewStatus: "dismissed" })).status, 403);
  });
});
