import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { env } from "./config/env";
import { checkOrigin, requireAuth, securityHeaders } from "./middleware/auth";
import { notFound, errorHandler } from "./middleware/errorHandler";
import authRoutes from "./routes/authRoutes";
import adminRoutes from "./routes/adminRoutes";
import clientRoutes from "./routes/clientRoutes";
import callRoutes from "./routes/callRoutes";
import violationRoutes from "./routes/violationRoutes";
import policyRoutes from "./routes/policyRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";

// The Express app WITHOUT listening on a port, so tests can start it themselves.
export const app = express();

app.disable("x-powered-by");
if (env.trustProxy) app.set("trust proxy", 1); // Render terminates HTTPS in front of us
app.use(securityHeaders);
app.use(cors({ origin: env.clientOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(checkOrigin);

// Public: used by the sidebar status dot and by Render's health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "voxguard-api",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes); // super_admin only (enforced inside the router)
app.use("/api/client", clientRoutes); // tenant users only (enforced inside the router)

// Existing endpoints, now behind authentication and tenant-scoped in their controllers
app.use("/api/calls", requireAuth, callRoutes);
app.use("/api/violations", requireAuth, violationRoutes);
app.use("/api/policies", requireAuth, policyRoutes);
app.use("/api/dashboard", requireAuth, dashboardRoutes);

app.use(notFound);
app.use(errorHandler);
