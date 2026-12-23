import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";
const isProd = nodeEnv === "production";

function required(name: string, minLength = 1): string {
  const v = process.env[name] ?? "";
  if (v.length < minLength) {
    throw new Error(`Environment variable ${name} is required (min ${minLength} characters)`);
  }
  return v;
}

export const env = {
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/voxguard",
  // Optional: if missing, the rule engine + fallback still work
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  nodeEnv,
  isProd,

  // Auth. In production the secret MUST be set; in development a fixed dev-only
  // secret is used so you can start without configuring anything.
  jwtSecret: isProd
    ? required("JWT_SECRET", 32)
    : process.env.JWT_SECRET || "dev-only-secret-change-me-dev-only-secret",
  // Browser origin(s) allowed to call the API, comma separated (e.g. your Vercel URL)
  clientOrigins: (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  // Behind Render's proxy: needed so Express sees https and sets Secure cookies
  trustProxy: process.env.TRUST_PROXY === "true" || isProd,
  invitationTtlHours: Number(process.env.INVITATION_TTL_HOURS) || 72,

  // Used only by the bootstrap script (never hardcoded)
  superAdminEmail: process.env.SUPER_ADMIN_EMAIL || "",
  superAdminPassword: process.env.SUPER_ADMIN_PASSWORD || "",
  superAdminName: process.env.SUPER_ADMIN_NAME || "Platform Admin",
};
