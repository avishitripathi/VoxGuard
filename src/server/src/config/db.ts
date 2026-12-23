
import * as dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env";
import { Call, Violation, Policy, AuditLog, Organization, User, Invitation } from "../models";

// Use public DNS only for MongoDB Atlas SRV connections.
// Plain mongodb:// URIs (local dev) use the system resolver.
if (env.mongoUri.startsWith("mongodb+srv://")) {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);
}

export async function connectDB(): Promise<void> {
  mongoose.connection.on("disconnected", () =>
    console.warn("MongoDB disconnected")
  );

  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });

  await Promise.all([
    Call.init(),
    Violation.init(),
    Policy.init(),
    AuditLog.init(),
    Organization.init(),
    User.init(),
    Invitation.init(),
  ]);

  console.log(
    `MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`
  );
}

