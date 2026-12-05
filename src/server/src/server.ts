
import fs from "node:fs";
import path from "node:path";

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { env } from "./config/env";
import { connectDB } from "./config/db";
import { seedPolicies } from "./config/seedPolicies";
import callRoutes from "./routes/callRoutes";
import violationRoutes from "./routes/violationRoutes";
import policyRoutes from "./routes/policyRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import { notFound, errorHandler } from "./middleware/errorHandler";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "voxguard-api",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/calls", callRoutes);
app.use("/api/violations", violationRoutes);
app.use("/api/policies", policyRoutes);
app.use("/api/dashboard", dashboardRoutes);
// Serve the production React frontend when STATIC_DIR is configured
if (env.staticDir && fs.existsSync(env.staticDir)) {
  app.use(express.static(env.staticDir));

  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(env.staticDir, "index.html"));
  });
}
app.use(notFound);
app.use(errorHandler);

async function start() {
  try {
    await connectDB();
    await seedPolicies();
    app.listen(env.port, () => {
      console.log(`VoxGuard API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

start();