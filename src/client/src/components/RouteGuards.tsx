import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import LoadingState from "./LoadingState";
import type { UserRole } from "../types";

// Everything inside requires a signed-in user. (The REAL protection is on the server:
// this only decides which screen to show.)
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Checking your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

// Restricts a group of routes to some roles; anyone else is sent to their home page
export function RoleRoute({ roles }: { roles: UserRole[] }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

// Login/signup pages: a signed-in user has no business here
export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Loading..." />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
