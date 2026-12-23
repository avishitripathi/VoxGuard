import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { ensureSuperAdmin } from "../services/bootstrapService";

// Usage: set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env, then: npm run bootstrap:admin
async function main() {
  await connectDB();
  const result = await ensureSuperAdmin();
  console.log(
    result === "created" ? "Done." : result === "exists" ? "A super admin already exists. Nothing to do." : "Skipped: set the env vars first."
  );
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
