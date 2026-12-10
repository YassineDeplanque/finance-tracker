import { Link } from "react-router-dom";
import { ArrowRight, CalendarClock, TrendingDown, TrendingUp } from "lucide-react";
import { useInsights } from "../context/InsightsContext";
import { formatCurrency, formatDate } from "../lib/format";
import { dayToDate } from "../lib/recurring";
import { monthName } from "../lib/insights";
import { Skeleton } from "./ui";
import { t } from "../i18n";

const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatCurrency(Math.abs(n))}`;

function Line({ label, value, hint }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-ink-muted">
        {label}
        {hint && <span className="block text-[12px] text-ink-muted/80">{hint}</span>}
      </span>
      <span className={`shrink-0 font-medium tabular-nums ${value < 0 ? "text-rose-600" : value > 0 ? "text-emerald-600" : ""}`}>
        {signed(value)}
      </span>
    </div>
  );
}

// "Around 640 € left on 31 December": now + recurring still due + everyday spending at this pace.
function ForecastCard() {
  const insights = useInsights();
  const f = insights?.forecast;

  if (!f) return <Skeleton className="mt-6 h-40 rounded-2xl" />;
  if (!f.hasData) return null;

  const good = f.projected >= 0;
  const nextOnes = f.upcoming.slice(0, 4);
  const month = monthName(f.month);

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold tracking-tight">{t("End of {month} forecast", { month })}</h2>
          <p className="text-sm text-ink-muted">
            {f.daysLeft === 0
              ? t("Last day of the month.")
              : t(f.daysLeft === 1 ? "1 day to go. An estimate from your usual spending and what's planned." : "{n} days to go. An estimate from your usual spending and what's planned.", { n: f.daysLeft })}
          </p>
        </div>
        <Link to="/recap" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
          {t("Monthly recap")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`rounded-2xl p-4 ${good ? "bg-emerald-50" : "bg-rose-50"}`}>
          <p className={`flex items-center gap-1.5 text-sm font-medium ${good ? "text-emerald-700" : "text-rose-700"}`}>
            {good ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
            {good ? t("Left at the end of the month") : t("Short at the end of the month")}
          </p>
          <p className={`mt-1 text-[28px] font-semibold tracking-tight tabular-nums ${good ? "text-emerald-700" : "text-rose-700"}`}>
            ≈ {formatCurrency(Math.round(f.projected))}
          </p>
          <p className={`text-[13px] ${good ? "text-emerald-700/80" : "text-rose-700/80"}`}>
            {t("{amount} once fixed payments are in", { amount: formatCurrency(Math.round(f.afterPlanned)) })}
          </p>
        </div>

        <div className="space-y-3">
          <Line label={t("So far this month")} value={f.now} />
          <Line label={t("Recurring still due")} value={f.planned} hint={t(f.upcoming.length === 1 ? "1 payment" : "{n} payments", { n: f.upcoming.length })} />
          <Line
            label={t("Everyday spending to come")}
            value={f.everyday}
            hint={f.perDay ? t(f.usual ? "about {amount} a day, your usual pace" : "about {amount} a day, this month's pace", { amount: formatCurrency(f.perDay) }) : t("not enough data yet")}
          />
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-ink-muted">
            <CalendarClock className="h-4 w-4" /> {t("Coming up this month")}
          </p>
          {nextOnes.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("No recurring payment left this month.")}</p>
          ) : (
            <ul className="space-y-2">
              {nextOnes.map((u) => (
                <li key={`${u.rule.id}-${u.date}`} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    {u.rule.name}
                    <span className="text-ink-muted"> · {formatDate(dayToDate(u.date)).replace(/ \d{4}$/, "")}</span>
                  </span>
                  <span className={`shrink-0 tabular-nums ${u.amount > 0 ? "text-emerald-600" : ""}`}>{signed(u.amount)}</span>
                </li>
              ))}
              {f.upcoming.length > nextOnes.length && (
                <li className="text-[13px] text-ink-muted">{t("+ {n} more", { n: f.upcoming.length - nextOnes.length })}</li>
              )}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default ForecastCard;
