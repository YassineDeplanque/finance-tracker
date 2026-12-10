import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Layers,
  ShieldCheck,
  ShoppingCart,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import NavbarDisconnected from "../components/NavbarDisconnected";
import { useAuth } from "../context/AuthContext";
import { formatCurrency } from "../lib/format";
import { t } from "../i18n";

const FEATURES = [
  {
    icon: Layers,
    get title() { return t("Every transaction in one place"); },
    get text() { return t("Add income and expenses in seconds, sort them by category and edit them whenever you need."); },
  },
  {
    icon: BarChart3,
    get title() { return t("Charts that actually tell you something"); },
    get text() { return t("Compare what comes in and what goes out, and see which categories eat most of your budget."); },
  },
  {
    icon: ShieldCheck,
    get title() { return t("Private by design"); },
    get text() { return t("Passwords are hashed with Argon2. Your financial data is never shared or reused."); },
  },
];

const BARS = [
  [62, 38],
  [70, 52],
  [58, 41],
  [80, 47],
  [66, 58],
  [88, 44],
];

function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-tr from-brand-200/60 via-brand-100/40 to-transparent blur-2xl" />
      <div className="card overflow-hidden p-5 shadow-pop sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">{t("Balance · this month")}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight">{formatCurrency(1284.5)}</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            {t("+12% vs last month")}
          </span>
        </div>

        <div className="mt-6 flex h-32 items-end gap-3">
          {BARS.map(([inc, exp], i) => (
            <div key={i} className="flex h-full flex-1 items-end gap-1">
              <div className="flex-1 rounded-md bg-brand-500" style={{ height: `${inc}%` }} />
              <div className="flex-1 rounded-md bg-brand-200" style={{ height: `${exp}%` }} />
            </div>
          ))}
        </div>

        <div className="mt-6 space-y-2.5">
          {[
            { icon: Wallet, label: t("Salary"), cat: t("Income"), amount: `+${formatCurrency(2100)}`, tone: "text-emerald-600", bg: "bg-emerald-50 text-emerald-600" },
            { icon: ShoppingCart, label: t("Groceries"), cat: t("Expense"), amount: `−${formatCurrency(64.2)}`, tone: "text-ink", bg: "bg-brand-50 text-brand-600" },
            { icon: UtensilsCrossed, label: t("Dining"), cat: t("Expense"), amount: `−${formatCurrency(28)}`, tone: "text-ink", bg: "bg-amber-50 text-amber-600" },
          ].map(({ icon: Icon, label, cat, amount, tone, bg }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
              <span className={`grid h-9 w-9 place-items-center rounded-lg ${bg}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-ink-muted">{cat}</p>
              </div>
              <p className={`text-sm font-semibold tabular-nums ${tone}`}>{amount}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function HomeDisconnected() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface">
      <NavbarDisconnected />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] opacity-60"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgb(var(--line)) 1px, transparent 0)",
            backgroundSize: "24px 24px",
            maskImage: "linear-gradient(to bottom, black, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent)",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-2 lg:gap-10 lg:pb-28">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-soft shadow-card">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {t("Free personal finance tracker")}
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[56px]">
              {t("Know exactly where your money goes.")}
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-ink-muted lg:mx-0">
              {t("BlueTrack brings your income and expenses together and turns them into clear charts, so you can make better decisions every month.")}
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link to={user ? "/dashboard" : "/signup"} className="btn-primary h-12 px-6 text-[15px]">
                {user ? t("Open my dashboard") : t("Create a free account")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link to="/signin" className="btn-secondary h-12 px-6 text-[15px]">
                  {t("I already have an account")}
                </Link>
              )}
            </div>
            <div className="mt-8 flex items-center justify-center gap-6 text-sm text-ink-muted lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> {t("Track income")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ArrowUpRight className="h-4 w-4 text-rose-500" /> {t("Control spending")}
              </span>
            </div>
          </div>

          <ProductPreview />
        </div>
      </section>

      {/* FEATURES */}
      <section className="border-t border-line bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand-600">{t("Features")}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("Everything you need, nothing you don't")}
            </h2>
            <p className="mt-4 text-ink-muted">
              {t("A focused tool to understand your budget, without the complexity of a banking app.")}
            </p>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-[17px] font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-night px-8 py-14 text-center sm:px-16">
            <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-brand-600/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-brand-400/30 blur-3xl" />
            <h2 className="relative text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {t("Take control of your budget today")}
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-white/70">
              {t("Create your account and add your first transaction in less than a minute.")}
            </p>
            <Link to="/signup" className="btn relative mt-8 h-12 bg-white px-6 text-[15px] text-night hover:bg-white/90">
              {t("Get started for free")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} BlueTrack · Yassine Deplanque</p>
          <div className="flex gap-5">
            <Link to="/signin" className="hover:text-ink">{t("Sign in")}</Link>
            <Link to="/signup" className="hover:text-ink">{t("Create account")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default HomeDisconnected;
