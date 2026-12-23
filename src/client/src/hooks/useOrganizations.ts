import { useFetch } from "./useFetch";
import type { Organization, Paginated } from "../types";

// All organizations (super admin only). Used for dropdowns.
export function useOrganizations(enabled: boolean) {
  const res = useFetch<Paginated<Organization>>(enabled ? "/admin/organizations?limit=100" : null);
  return { organizations: res.data?.data ?? [], loading: res.loading };
}
