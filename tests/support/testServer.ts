// Shared helpers for the integration tests: boots the real Express app against a throwaway
// MongoDB database and gives each test user their own cookie jar.
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

export const SUPER_ADMIN = { email: "owner@voxguard.test", password: "Sup3rSecretPass" };
export const STRONG_PASSWORD = "Str0ngPassw0rd";

export interface TestContext {
  baseUrl: string;
  server: Server;
  models: typeof import("../../src/server/src/models");
  connection: typeof import("../../src/server/src/models").Call.db;
}

export async function startTestServer(): Promise<TestContext | null> {
  const base = process.env.MONGODB_URI_TEST || "mongodb://127.0.0.1:27017";
  // Must be set BEFORE the app modules are imported (env.ts reads them once)
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = `${base.replace(/\/$/, "")}/voxguard_test_${process.pid}`;
  process.env.GEMINI_API_KEY = ""; // tests never call the real Gemini API
  process.env.SUPER_ADMIN_EMAIL = SUPER_ADMIN.email;
  process.env.SUPER_ADMIN_PASSWORD = SUPER_ADMIN.password;
  process.env.CLIENT_ORIGIN = "http://localhost:5173";

  const { connectDB } = await import("../../src/server/src/config/db");
  try {
    await connectDB();
  } catch {
    return null; // no MongoDB reachable: caller skips the suite
  }
  const { seedPolicies } = await import("../../src/server/src/config/seedPolicies");
  const { ensureSuperAdmin } = await import("../../src/server/src/services/bootstrapService");
  const { app } = await import("../../src/server/src/app");
  const models = await import("../../src/server/src/models");

  await seedPolicies();
  await ensureSuperAdmin();

  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  return { baseUrl: `http://127.0.0.1:${port}`, server, models, connection: models.Call.db };
}

export async function stopTestServer(ctx: TestContext) {
  await new Promise((r) => ctx.server.close(r));
  await ctx.connection.dropDatabase();
  await ctx.connection.close();
}

export interface ApiResult<T = any> {
  status: number;
  body: T;
  setCookie: string[];
}

// A tiny HTTP client that remembers cookies, like a browser tab
export class Browser {
  cookie = "";
  constructor(private baseUrl: string) {}

  async request(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<ApiResult> {
    const res = await fetch(this.baseUrl + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.getSetCookie();
    for (const c of setCookie) {
      const pair = c.split(";")[0];
      // an emptied cookie means "logged out"
      this.cookie = pair.endsWith("=") ? "" : pair;
    }
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie };
  }
  get = (p: string) => this.request("GET", p);
  post = (p: string, b?: unknown, h?: Record<string, string>) => this.request("POST", p, b ?? {}, h);
  patch = (p: string, b: unknown) => this.request("PATCH", p, b);
  del = (p: string) => this.request("DELETE", p);

  async login(email: string, password: string, rememberMe = false) {
    return this.post("/api/auth/login", { email, password, rememberMe });
  }
}

export const tokenFromInviteUrl = (url: string) => new URL(url).searchParams.get("token")!;
