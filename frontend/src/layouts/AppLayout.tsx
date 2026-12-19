import { History, LayoutDashboard, LogOut, Menu, Network, PlusCircle, Settings, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { DemoBanner } from "../components/DemoBanner";
import { Logo } from "../components/Logo";
import { useApi } from "../services/ApiContext";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/assessments/new", label: "New assessment", icon: PlusCircle, end: false },
  { to: "/knowledge-map", label: "Knowledge map", icon: Network, end: false },
  { to: "/history", label: "History", icon: History, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? "bg-accent-100 text-accent-800" : "text-ink-soft hover:bg-accent-50 hover:text-ink"
              }`
            }
          >
            <Icon className="size-4.5 shrink-0" aria-hidden />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function UserBox() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <div className="rounded-xl border border-line bg-canvas p-3 text-sm">
      <p className="truncate font-medium">{user.displayName}</p>
      <p className="text-xs text-ink-faint">{user.isDemo ? "Demo identity — not a real account" : (user.email ?? "Signed in")}</p>
      <button type="button" className="btn-ghost mt-2 w-full justify-start px-2 py-1.5" onClick={() => void signOut()}>
        <LogOut className="size-4" aria-hidden /> Sign out
      </button>
    </div>
  );
}

export function AppLayout() {
  const api = useApi();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  // Close the mobile menu whenever the route changes (state derived during render).
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMenuOpen(false);
  }

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-lg bg-accent-700 px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      {api.kind === "mock" && <DemoBanner />}

      {/* Mobile header */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          className="btn-ghost px-2.5"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        </button>
      </header>
      {menuOpen && (
        <nav id="mobile-nav" aria-label="Main" className="no-print border-b border-line bg-surface px-4 py-3 lg:hidden">
          <NavItems onNavigate={() => setMenuOpen(false)} />
          <div className="mt-3">
            <UserBox />
          </div>
        </nav>
      )}

      <div className="mx-auto flex max-w-[1440px]">
        <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-line bg-surface px-4 py-6 lg:flex">
          <div>
            <div className="px-2">
              <Logo />
              <p className="mt-1 text-xs text-ink-faint">Understand how well you understand</p>
            </div>
            <nav aria-label="Main" className="mt-8">
              <NavItems />
            </nav>
          </div>
          <UserBox />
        </aside>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
