import type { Request } from "express";
import { Types } from "mongoose";
import { AppError } from "./errorHandler";
import { getAuth } from "./auth";
import { Organization } from "../models";

// THE tenant-isolation rule, used by every data endpoint:
//  - client users: always their OWN organization. A different organizationId in the
//    request is rejected, and the value is never taken from the client otherwise.
//  - super_admin: all organizations, or one if `requested` is given.
export function tenantScope(req: Request, requested?: string): { organizationId?: Types.ObjectId } {
  const auth = getAuth(req);
  if (auth.role === "super_admin") {
    return requested ? { organizationId: new Types.ObjectId(requested) } : {};
  }
  if (!auth.organizationId) throw new AppError(403, "Account is not linked to an organization");
  if (requested && requested !== auth.organizationId) throw new AppError(403, "Access to that organization is not allowed");
  return { organizationId: new Types.ObjectId(auth.organizationId) };
}

// Which organization should a NEW record belong to?
export async function organizationForWrite(req: Request, requested?: string): Promise<Types.ObjectId> {
  const auth = getAuth(req);
  if (auth.role !== "super_admin") {
    const scope = tenantScope(req, requested);
    return scope.organizationId!;
  }
  if (!requested) throw new AppError(400, "organizationId is required when submitting as super admin");
  const org = await Organization.findById(requested).select("status").lean();
  if (!org) throw new AppError(404, "Organization not found");
  if (org.status !== "active") throw new AppError(400, "Organization is inactive");
  return new Types.ObjectId(requested);
}
