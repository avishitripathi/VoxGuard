import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  PhoneCall,
  ShieldAlert,
  ScrollText,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { useApiHealth } from "../hooks/useApiHealth";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/calls", label: "Call Monitoring", icon: PhoneCall, end: false },
  { to: "/violations", label: "Violations", icon: ShieldAlert, end: false },
  { to: "/policies", label: "Policies", icon: ScrollText, end: false },
];

const healthStyle = {
  checking: { dot: "bg-amber-400", text: "Checking API..." },
  online: { dot: "bg-emerald-500", text: "API online" },
  offline: { dot: "bg-red-500", text: "API offline" },
};

export default function Layout() {
  const [open, setOpen] = useState(false);
  const health = healthStyle[useApiHealth()];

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
          {navItems.map(({ to, label, icon: Icon, end }) => (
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

        <div className="flex items-center gap-2 border-t border-slate-800 px-5 py-4 text-xs">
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