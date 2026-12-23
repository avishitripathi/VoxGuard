import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  PhoneCall,
  ShieldAlert,
  ScrollText,
  ShieldCheck,
  Building2,
  Users,
  UserCircle,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { useApiHealth } from "../hooks/useApiHealth";
import { useAuth } from "../hooks/useAuth";
import { ROLE_LABELS } from "../utils/format";
import type { UserRole } from "../types";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end: boolean;
  roles: UserRole[]; // who sees this link (the server enforces the same rules)
}

const ALL: UserRole[] = ["super_admin", "client_admin", "client_member"];
const navItems: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, roles: ALL },
  { to: "/calls", label: "Call Monitoring", icon: PhoneCall, end: false, roles: ALL },
  { to: "/violations", label: "Violations", icon: ShieldAlert, end: false, roles: ALL },
  { to: "/policies", label: "Policies", icon: ScrollText, end: false, roles: ALL },
  { to: "/admin/organizations", label: "Organizations", icon: Building2, end: false, roles: ["super_admin"] },
  { to: "/team", label: "Team", icon: Users, end: false, roles: ["client_admin"] },
  { to: "/organization", label: "Organization", icon: Building2, end: false, roles: ["client_admin", "client_member"] },
];

const healthStyle = {
  checking: { dot: "bg-amber-400", text: "Checking API..." },
  online: { dot: "bg-emerald-500", text: "API online" },
  offline: { dot: "bg-red-500", text: "API offline" },
};

export default function Layout() {
  const [open, setOpen] = useState(false);
  const health = healthStyle[useApiHealth()];
  const { user, logout } = useAuth();
  const items = navItems.filter((n) => user && n.roles.includes(user.role));

  return (
    <div className="min-h-screen">
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <div className="flex items-center gap-2.5 text-white">
            <ShieldCheck className="h-7 w-7 text-indigo-400" />
            <span className="text-lg font-semibold tracking-tight">VoxGuard</span>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 flex-1 space-y-1 px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="border-t border-slate-800 px-3 py-3">
            <NavLink
              to="/profile"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 ${isActive ? "bg-slate-800" : "hover:bg-slate-800"}`
              }
            >
              <UserCircle className="h-8 w-8 shrink-0 text-slate-400" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{user.name}</span>
                <span className="block truncate text-xs text-slate-400">
                  {ROLE_LABELS[user.role]}
                  {user.organization ? ` · ${user.organization.name}` : ""}
                </span>
              </span>
            </NavLink>
            <button
              onClick={() => void logout()}
              className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-5 w-5" /> Sign out
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-slate-800 px-5 py-3 text-xs">
          <span className={`h-2 w-2 rounded-full ${health.dot}`} />
          {health.text}
        </div>
      </aside>

      {/* Main area */}
      <div className="lg:pl-64">
        <header className="flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-6 w-6 text-slate-700" />
          </button>
          <span className="font-semibold">VoxGuard</span>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}