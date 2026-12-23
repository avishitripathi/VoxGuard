import { env } from "./config/env";
import { connectDB } from "./config/db";
import { seedPolicies } from "./config/seedPolicies";
import { ensureSuperAdmin } from "./services/bootstrapService";
import { app } from "./app";

async function start() {
  try {
    await connectDB();
    await seedPolicies();
    await ensureSuperAdmin();
    app.listen(env.port, () => {
      console.log(`VoxGuard API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

start();
