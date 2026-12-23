import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import { ProtectedRoute, PublicOnlyRoute, RoleRoute } from "./components/RouteGuards";
import { useAuth } from "./hooks/useAuth";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import DashboardPage from "./pages/DashboardPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import CallsPage from "./pages/CallsPage";
import CallDetailPage from "./pages/CallDetailPage";
import ViolationsPage from "./pages/ViolationsPage";
import PoliciesPage from "./pages/PoliciesPage";
import OrganizationsPage from "./pages/OrganizationsPage";
import OrganizationDetailPage from "./pages/OrganizationDetailPage";
import TeamPage from "./pages/TeamPage";
import MyOrganizationPage from "./pages/MyOrganizationPage";
import ProfilePage from "./pages/ProfilePage";
import NotFoundPage from "./pages/NotFoundPage";

// "/" shows the platform dashboard for the super admin and the organization dashboard for clients
function Home() {
  const { user } = useAuth();
  return user?.role === "super_admin" ? <AdminDashboardPage /> : <DashboardPage />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="calls" element={<CallsPage />} />
          <Route path="calls/:id" element={<CallDetailPage />} />
          <Route path="violations" element={<ViolationsPage />} />
          <Route path="policies" element={<PoliciesPage />} />
          <Route path="profile" element={<ProfilePage />} />

          <Route element={<RoleRoute roles={["super_admin"]} />}>
            <Route path="admin/organizations" element={<OrganizationsPage />} />
            <Route path="admin/organizations/:id" element={<OrganizationDetailPage />} />
          </Route>

          <Route element={<RoleRoute roles={["client_admin", "client_member"]} />}>
            <Route path="organization" element={<MyOrganizationPage />} />
          </Route>
          <Route element={<RoleRoute roles={["client_admin"]} />}>
            <Route path="team" element={<TeamPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
