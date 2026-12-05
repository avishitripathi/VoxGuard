import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/voxguard",
  // Optional: if missing, the rule engine + fallback still work (Phase 6)
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  nodeEnv: process.env.NODE_ENV || "development",
  staticDir: process.env.STATIC_DIR || "",
};