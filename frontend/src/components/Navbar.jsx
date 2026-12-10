import { Link, NavLink } from "react-router-dom";
import { LayoutDashboard, ArrowLeftRight, MessageSquare, LogOut, Target, Settings, Repeat, PiggyBank, CalendarRange } from "lucide-react";
import AlertsBell from "./AlertsBell";
import LanguageSwitch from "./LanguageSwitch";
import ThemeSwitch from "./ThemeSwitch";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./ui";
import { t } from "../i18n";

export const NAV_ITEMS = [
  { to: "/dashboard", get label() { return t("Dashboard"); }, icon: LayoutDashboard },
  { to: "/transactions", get label() { return t("Transactions"); }, icon: ArrowLeftRight },
  { to: "/budgets", get label() { return t("Budgets"); }, icon: Target },
  { to: "/recurring", get label() { return t("Recurring"); }, icon: Repeat },
  { to: "/goals", get label() { return t("Goals"); }, icon: PiggyBank },
  // Not in the phone tab bar (5 tabs max): reached from the dashboard and settings
  { to: "/recap", get label() { return t("Monthly recap"); }, icon: CalendarRange, mobile: false },
  { to: "/contact", get label() { return t("Feedback"); }, icon: MessageSquare, mobile: false },
];

const initials = (user) =>
  ((user?.name?.[0] || "") + (user?.lastname?.[0] || "")).toUpperCase() ||
  (user?.email?.[0] || "?").toUpperCase();

function Avatar({ user, className = "h-9 w-9 text-sm" }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-700 ${className}`}
    >
      {initials(user)}
    </span>
  );
}

// ProtectedRoutes sends the user to the home page once signed out.
function useLogout() {
  const { logout } = useAuth();
  return logout;
}

// Desktop sidebar
export function Sidebar() {
  const { user } = useAuth();
  const handleLogout = useLogout();
  const fullName = [user?.name, user?.lastname].filter(Boolean).join(" ");

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-16 items-center justify-between pl-6 pr-3">
        <Link to="/dashboard">
          <Logo />
        </Link>
        <div className="flex items-center">
          <LanguageSwitch />
          <AlertsBell />
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 pt-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-canvas hover:text-ink"
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-1 border-t border-line p-3">
        <div className="flex items-center gap-1">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex h-10 flex-1 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-canvas hover:text-ink"
              }`
            }
          >
            <Settings className="h-[18px] w-[18px]" />
            {t("Settings")}
          </NavLink>
          <ThemeSwitch />
        </div>
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Link to="/settings" className="flex min-w-0 flex-1 items-center gap-3" title={t("Account settings")}>
            <Avatar user={user} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{fullName || t("My account")}</p>
              <p className="truncate text-xs text-ink-muted">{user?.email}</p>
            </div>
          </Link>
          <button onClick={handleLogout} className="btn-icon" aria-label={t("Sign out")} title={t("Sign out")}>
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </aside>
  );
}

// Mobile top bar + bottom tab bar
export function MobileNav() {
  const { user } = useAuth();
  const handleLogout = useLogout();

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur md:hidden">
        <Link to="/dashboard">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <ThemeSwitch />
          <LanguageSwitch />
          <AlertsBell align="right" />
          <Link to="/settings" aria-label={t("Account settings")}>
            <Avatar user={user} className="h-8 w-8 text-xs" />
          </Link>
          <button onClick={handleLogout} className="btn-icon" aria-label={t("Sign out")}>
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV_ITEMS.filter((item) => item.mobile !== false).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? "text-brand-600" : "text-ink-muted"
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
