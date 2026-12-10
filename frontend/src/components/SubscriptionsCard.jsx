import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import "chart.js/auto";
import { ArrowRight, Plus, Repeat } from "lucide-react";
import { formatCompactCurrency, formatCurrency, formatDate } from "../lib/format";
import useRecurring, {
  PER,
  dayToDate,
  daysUntil,
  dueLabel,
  isRunning,
  monthlyAmount,
  subscriptionColor,
} from "../lib/recurring";
import { Skeleton } from "./ui";
import { chartColors, useTheme } from "../theme";
import { t } from "../i18n";

const tooltipBase = {
  padding: 10,
  cornerRadius: 8,
  titleFont: { family: "Inter Variable", weight: "600" },
  bodyFont: { family: "Inter Variable" },
  boxPadding: 4,
};

/**
 * Every running subscription, by name: what each one costs per month (chart),
 * when it is charged next (soon = highlighted) and what was paid over the period.
 */
const tooltipFor = (c) => ({ ...tooltipBase, backgroundColor: c.tooltip });

function SubscriptionsCard({ paid, periodLabel }) {
  useTheme(); // charts redraw with the theme's colors
  const colors = chartColors();
  const { rules, loading } = useRecurring();

  const subs = useMemo(
    () =>
      rules
        .filter((r) => r.kind === "subscription" && isRunning(r))
        .map((r) => ({ ...r, monthly: monthlyAmount(r) }))
        .sort((a, b) => b.monthly - a.monthly)
        .map((r, i) => ({ ...r, color: subscriptionColor(i) })),
    [rules]
  );
  const paused = rules.filter((r) => r.kind === "subscription" && !isRunning(r)).length;
  const perMonth = subs.reduce((s, r) => s + r.monthly, 0);
  const byDate = [...subs].sort((a, b) => (a.next_date < b.next_date ? -1 : 1));
  const dueSoon = subs.filter((r) => daysUntil(r.next_date) <= 7).length;

  if (loading) return <Skeleton className="mt-6 h-64 w-full rounded-2xl" />;

  if (subs.length === 0) {
    return (
      <section className="card mt-6 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-purple-50 text-purple-600">
          <Repeat className="h-5 w-5" />
        </span>
        <div className="flex-1">
          <h2 className="font-semibold tracking-tight">{t("Subscriptions")}</h2>
          <p className="text-sm text-ink-muted">
            {paused > 0
              ? t(paused === 1 ? "1 paused subscription. Nothing running right now." : "{n} paused subscriptions. Nothing running right now.", { n: paused })
              : paid > 0
              ? t("You paid {amount} in subscriptions {period}. Add them by name to see each one here.", { amount: formatCurrency(paid), period: periodLabel })
              : t("Add Netflix, Spotify, your gym… by name: each one shows up here, with its next payment.")}
          </p>
        </div>
        <Link to="/recurring" className="btn-secondary">
          <Plus className="h-4 w-4" /> {t("Add subscriptions")}
        </Link>
      </section>
    );
  }

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold tracking-tight">{t("Subscriptions")}</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            <span className="font-medium text-ink tabular-nums">{formatCurrency(perMonth)}</span> {t("per month")} ·{" "}
            {t("{n} active", { n: subs.length })}
            {paused > 0 && ` · ${t("{n} paused", { n: paused })}`}
            {paid > 0 && (
              <>
                {" "}· <span className="tabular-nums">{formatCurrency(paid)}</span> {t("paid {period}", { period: periodLabel })}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {dueSoon > 0 && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
              {t("{n} due this week", { n: dueSoon })}
            </span>
          )}
          <Link to="/recurring" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
            {t("Manage")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-5">
        {/* Monthly cost of each subscription */}
        <div className="lg:col-span-3" style={{ height: Math.max(140, subs.length * 34 + 30) }}>
          <Bar
            data={{
              labels: subs.map((r) => r.name),
              datasets: [
                {
                  data: subs.map((r) => Number(r.monthly.toFixed(2))),
                  backgroundColor: subs.map((r) => r.color),
                  borderRadius: 6,
                  barThickness: 18,
                },
              ],
            }}
            options={{
              indexAxis: "y",
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: {
                  ...tooltipFor(colors),
                  callbacks: {
                    label: (c) => {
                      const r = subs[c.dataIndex];
                      const real = r.frequency === "monthly" ? "" : ` (${t("{amount} per {per}", { amount: formatCurrency(r.amount), per: PER[r.frequency] })})`;
                      return ` ${formatCurrency(r.monthly)} ${t("per month")}${real}`;
                    },
                    afterLabel: (c) => ` ${t("Next: {date}", { date: formatDate(dayToDate(subs[c.dataIndex].next_date)) })}`,
                  },
                },
              },
              scales: {
                x: {
                  beginAtZero: true,
                  border: { display: false },
                  grid: { color: colors.grid },
                  ticks: { color: colors.tick, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => formatCompactCurrency(v) },
                },
                y: {
                  grid: { display: false },
                  border: { display: false },
                  ticks: { color: colors.tickStrong, font: { size: 12, weight: "500" } },
                },
              },
            }}
          />
        </div>

        {/* Next payments */}
        <div className="lg:col-span-2">
          <p className="text-[13px] font-medium text-ink-muted">{t("Next payments")}</p>
          <ul className="mt-2 divide-y divide-line">
            {byDate.map((r) => {
              const days = daysUntil(r.next_date);
              const soon = days <= 7;
              return (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.name}</p>
                    <p className="text-[12px] text-ink-muted">{formatDate(dayToDate(r.next_date))}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      soon ? "bg-amber-50 text-amber-700" : "bg-canvas text-ink-muted"
                    }`}
                  >
                    {dueLabel(r.next_date)}
                  </span>
                  <span className="w-20 shrink-0 text-right text-sm font-medium tabular-nums">
                    {formatCurrency(r.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default SubscriptionsCard;
