import { Organization } from "../models";

export const DEMO_ORG_NAME = "VoxGuard Demo";

// The organization that owns the sample calls (and any legacy pre-multi-tenant data)
export async function getOrCreateDemoOrg() {
  const existing = await Organization.findOne({ name: DEMO_ORG_NAME }).collation({ locale: "en", strength: 2 });
  if (existing) return existing;
  return Organization.create({ name: DEMO_ORG_NAME, contactEmail: "demo@voxguard.local" });
}
