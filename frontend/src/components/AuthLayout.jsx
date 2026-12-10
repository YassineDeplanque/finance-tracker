import { Link } from "react-router-dom";
import { TrendingUp, ShieldCheck, PieChart } from "lucide-react";
import { Logo } from "./ui";
import LanguageSwitch from "./LanguageSwitch";
import ThemeSwitch from "./ThemeSwitch";
import { t } from "../i18n";

const POINTS = [
  { icon: TrendingUp, get text() { return t("See where your money goes, month after month"); } },
  { icon: PieChart, get text() { return t("Spending broken down by category, automatically"); } },
  { icon: ShieldCheck, get text() { return t("Passwords hashed with Argon2, your data stays yours"); } },
];

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[1fr_minmax(0,560px)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label={t("BlueTrack home")}>
            <Logo />
          </Link>
          <div className="flex items-center">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm animate-slide-up">
            <h1 className="text-[28px] font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] text-ink-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <p className="mt-8 text-center text-sm text-ink-muted">{footer}</p>}
          </div>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-brand-600 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-400/40 blur-3xl" />

        <div className="relative">
          <p className="text-sm font-medium uppercase tracking-[0.14em] text-[#bfd3fe]">{t("Personal finance")}</p>
          <h2 className="mt-4 max-w-md text-[34px] font-semibold leading-tight tracking-tight text-white">
            {t("Clarity on every euro you earn and spend.")}
          </h2>
        </div>

        <ul className="relative space-y-5">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-4 text-[15px] text-[#eef4ff]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                <Icon className="h-5 w-5 text-white" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

export default AuthLayout;
