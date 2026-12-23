import type { UserRole } from "./index";

// What the server knows about the signed-in user. Built from the DATABASE on every
// request (never trusted from the token payload alone).
export interface AuthContext {
  userId: string;
  role: UserRole;
  organizationId: string | null; // null only for super_admin
  name: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
