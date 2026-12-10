import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import "chart.js/auto";
import { ArrowDownRight, ArrowUpRight, CalendarRange, ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import { useInsights } from "../context/InsightsContext";
import { categoryMeta, categoryName } from "../lib/categories";
import { formatCompactCurrency, formatCurrency, toInputDate } from "../lib/format";
import { isSubscription, todayDay } from "../lib/recurring";
import { monthLabel, monthName, shiftMonth } from "../lib/insights";
import { chartColors, useTheme } from "../theme";
import TransactionRow from "../components/TransactionRow";
import { EmptyState, PageHeader, Skeleton } from "../components/ui";
import { t as tr } from "../i18n";

const sum = (list) => list.reduce((s, t) => s + t.amount, 0);
const byCategory = (list) =>
  list.reduce((acc, t) => {
    acc[t.label || "Other"] = (acc[t.label || "Other"] || 0) + t.amount;
    return acc;
  }, {});

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function Figure({ label, value, previous, higherIsGood, tone = "" }) {
  const diff = previous ? ((value - previous) / Math.abs(previous)) * 100 : null;
  const good = diff !== null && (higherIsGood ? diff >= 0 : diff <= 0);
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-sm font-medium text-ink-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums sm:text-2xl ${tone}`}>{formatCurrency(value)}</p>
      {diff !== null && Math.abs(diff) >= 0.5 ? (
        <p className={`mt-0.5 inline-flex items-center gap-1 text-[13px] ${good ? "text-emerald-600" : "text-rose-600"}`}>
          {diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
          {tr("{n}% vs previous month", { n: Math.abs(Math.round(diff)) })}
        </p>
      ) : (
        <p className="mt-0.5 text-[13px] text-ink-muted">{previous ? tr("Same as previous month") : " "}</p>
      )}
    </div>
  );
}

function Recap() {
  useTheme(); // charts redraw with the theme's colors
  const colors = chartColors();
  const insights = useInsights();
  const [params, setParams] = useSearchParams();
  const current = todayDay().slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(params.get("month") || "") ? params.get("month") : shiftMonth(current, -1);
  const prev = shiftMonth(month, -1);
  const go = (m) => setParams(m === shiftMonth(current, -1) ? {} : { month: m });

  const all = insights?.all;
  const loading = !all || all.loading;

  const data = useMemo(() => {
    if (!all) return null;
    const of = (list, m) => list.filter((t) => toInputDate(t.date).slice(0, 7) === m);
    const inc = of(all.income, month);
    const exp = of(all.expenses, month);
    const pInc = of(all.income, prev);
    const pExp = of(all.expenses, prev);
    const cats = byCategory(exp);
    const pCats = byCategory(pExp);
    const changes = Object.keys({ ...cats, ...pCats })
      .map((name) => ({ name, now: cats[name] || 0, before: pCats[name] || 0, diff: (cats[name] || 0) - (pCats[name] || 0) }))
      .filter((c) => Math.abs(c.diff) >= 1)
      .sort((a, b) => b.diff - a.diff);
    const subs = exp.filter(isSubscription);
    const subsByName = Object.entries(
      subs.reduce((acc, t) => {
        const n = t.name || t.note || tr("Unnamed");
        acc[n] = (acc[n] || 0) + t.amount;
        return acc;
      }, {})
    ).sort((a, b) => b[1] - a[1]);
    // the 6 months up to this one, for the trend chart
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
    const trend = months.map((m) => ({ m, inc: sum(of(all.income, m)), exp: sum(of(all.expenses, m)) }));
    const earliest = [...all.income, ...all.expenses].reduce((min, t) => {
      const m = toInputDate(t.date).slice(0, 7);
      return !min || m < min ? m : min;
    }, null);
    return {
      income: sum(inc),
      expenses: sum(exp),
      pIncome: sum(pInc),
      pExpenses: sum(pExp),
      categories: Object.entries(cats).sort((a, b) => b[1] - a[1]),
      rises: changes.filter((c) => c.diff > 0).slice(0, 3),
      falls: changes.filter((c) => c.diff < 0).reverse().slice(0, 3),
      biggest: [...exp].sort((a, b) => b.amount - a.amount).slice(0, 5),
      subs: sum(subs),
      subsByName,
      trend,
      earliest,
      count: inc.length + exp.length,
    };
  }, [all, month, prev]);

  const balance = data ? data.income - data.expenses : 0;
  const pBalance = data ? data.pIncome - data.pExpenses : 0;
  const rate = data && data.income > 0 ? Math.round((balance / data.income) * 100) : null;
  const canPrev = data?.earliest && month > data.earliest;
  const canNext = month < current;

  return (
    <>
      <PageHeader
        title={tr("{month} in a nutshell", { month: capitalize(monthLabel(month)) })}
        subtitle={month === current ? tr("This month so far.") : tr("Where your money went, in one page.")}
        actions={
          <div className="flex items-center gap-1">
            <button className="btn-secondary h-10 w-10 p-0" onClick={() => go(prev)} disabled={!canPrev} aria-label={tr("Previous month")}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="w-28 text-center text-sm font-medium">{monthLabel(month, "short")}</span>
            <button className="btn-secondary h-10 w-10 p-0" onClick={() => go(shiftMonth(month, 1))} disabled={!canNext} aria-label={tr("Next month")}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : data.count === 0 ? (
        <div className="card">
          <EmptyState icon={CalendarRange} title={tr("Nothing in {month}", { month: monthLabel(month) })} text={tr("No income or expense was recorded this month.")} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Figure label={tr("Spent")} value={data.expenses} previous={data.pExpenses} />
            <Figure label={tr("Earned")} value={data.income} previous={data.pIncome} higherIsGood tone="text-emerald-600" />
            <Figure label={tr("Saved")} value={balance} previous={pBalance} higherIsGood tone={balance < 0 ? "text-rose-600" : ""} />
            <div className="card p-4 sm:p-5">
              <p className="text-sm font-medium text-ink-muted">{tr("Savings rate")}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{rate === null ? "—" : tr("{n}%", { n: rate })}</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">{tr("of what came in")}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <h2 className="font-semibold tracking-tight">{tr("Where it went")}</h2>
              <ul className="mt-4 space-y-3">
                {data.categories.slice(0, 8).map(([name, amount], i) => {
                  const { color, icon: Icon } = categoryMeta(name, i);
                  return (
                    <li key={name} className="text-sm">
                      <div className="flex items-center gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `${color}1a`, color }}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="flex-1 truncate">{categoryName(name)}</span>
                        <span className="text-ink-muted tabular-nums">{Math.round((amount / data.expenses) * 100)}%</span>
                        <span className="w-24 text-right font-medium tabular-nums">{formatCurrency(amount)}</span>
                      </div>
                      <div className="ml-10 mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full" style={{ width: `${(amount / data.categories[0][1]) * 100}%`, backgroundColor: color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="font-semibold tracking-tight">{tr("Compared to {month}", { month: monthName(prev) })}</h2>
              {data.rises.length + data.falls.length === 0 ? (
                <p className="mt-4 text-sm text-ink-muted">{tr("Nothing to compare with.")}</p>
              ) : (
                <div className="mt-4 space-y-5">
                  {[
                    [tr("Up the most"), data.rises, "text-rose-600", "+"],
                    [tr("Down the most"), data.falls, "text-emerald-600", "−"],
                  ].map(
                    ([title, list, tone, sign]) =>
                      list.length > 0 && (
                        <div key={title}>
                          <p className="mb-2 text-[13px] font-medium text-ink-muted">{title}</p>
                          <ul className="space-y-2">
                            {list.map((c) => (
                              <li key={c.name} className="flex items-center justify-between gap-3 text-sm">
                                <span className="truncate">{categoryName(c.name)}</span>
                                <span className="shrink-0 tabular-nums">
                                  <span className="text-ink-muted">
                                    {formatCurrency(c.before)} → {formatCurrency(c.now)}
                                  </span>{" "}
                                  <span className={`font-medium ${tone}`}>
                                    {sign}
                                    {formatCurrency(Math.abs(c.diff))}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <section className="card overflow-hidden lg:col-span-3">
              <h2 className="px-5 pb-2 pt-5 font-semibold tracking-tight sm:px-6">{tr("Biggest expenses")}</h2>
              {data.biggest.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-ink-muted">{tr("No expense this month.")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.biggest.map((tx) => (
                    <TransactionRow key={`${tx.type}-${tx.id}`} tx={tx} />
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5 sm:p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold tracking-tight">{tr("Subscriptions")}</h2>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-purple-600">
                  <Repeat className="h-4 w-4" /> {formatCurrency(data.subs)}
                </span>
              </div>
              {data.subsByName.length === 0 ? (
                <p className="mt-4 text-sm text-ink-muted">{tr("No subscription paid this month.")}</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {data.subsByName.map(([name, amount]) => (
                    <li key={name} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-ink-soft">{name}</span>
                      <span className="tabular-nums">{formatCurrency(amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.expenses > 0 && data.subs > 0 && (
                <p className="mt-4 text-[13px] text-ink-muted">
                  {tr("{n}% of your spending · {amount} a year at this rate", { n: Math.round((data.subs / data.expenses) * 100), amount: formatCurrency(data.subs * 12) })}
                </p>
              )}
            </section>
          </div>

          <section className="card mt-6 p-5 sm:p-6">
            <h2 className="font-semibold tracking-tight">{tr("Last 6 months")}</h2>
            <div className="mt-4 h-56">
              <Bar
                data={{
                  labels: data.trend.map((t) => monthLabel(t.m, "short").split(" ")[0]),
                  datasets: [
                    { label: tr("Income"), data: data.trend.map((t) => t.inc), backgroundColor: data.trend.map((t) => (t.m === month ? "#10b981" : "#a7f3d0")), borderRadius: 4, maxBarThickness: 22 },
                    { label: tr("Expenses"), data: data.trend.map((t) => t.exp), backgroundColor: data.trend.map((t) => (t.m === month ? "#fb7185" : "#fecdd3")), borderRadius: 4, maxBarThickness: 22 },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  interaction: { mode: "index", intersect: false },
                  plugins: {
                    legend: { display: false },
                    tooltip: { backgroundColor: colors.tooltip, callbacks: { label: (c) => ` ${c.dataset.label}: ${formatCurrency(c.raw)}` } },
                  },
                  scales: {
                    x: { grid: { display: false }, border: { display: false }, ticks: { color: colors.tick, font: { size: 11 } } },
                    y: {
                      beginAtZero: true,
                      border: { display: false },
                      grid: { color: colors.grid },
                      ticks: { color: colors.tick, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => formatCompactCurrency(v) },
                    },
                  },
                }}
              />
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default Recap;
