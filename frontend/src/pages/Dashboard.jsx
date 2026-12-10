import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, Doughnut } from "react-chartjs-2";
import "chart.js/auto";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  Receipt,
  BarChart3,
  RefreshCw,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTransactionModal } from "../context/TransactionModalContext";
import useTransactions from "../lib/useTransactions";
import useBudgets, { spentByCategory } from "../lib/useBudgets";
import { categoryMeta, categoryName } from "../lib/categories";
import {
  COMPARE_LABEL,
  PERIODS,
  PERIOD_PHRASE,
  formatCompactCurrency,
  formatCurrency,
  formatWholeCurrency,
  inPeriod,
  toInputDate,
} from "../lib/format";
import TransactionRow from "../components/TransactionRow";
import BudgetProgress from "../components/BudgetProgress";
import SubscriptionsCard from "../components/SubscriptionsCard";
import ForecastCard from "../components/ForecastCard";
import { chartColors, useTheme } from "../theme";
import { isSubscription } from "../lib/recurring";
import { EmptyState, Kbd, PageHeader, SegmentedControl, Skeleton } from "../components/ui";
import { t as tr, locale } from "../i18n";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return tr("Good morning");
  if (h < 18) return tr("Good afternoon");
  return tr("Good evening");
};

// "11,99 € paid this month" / "paid over 3 months" / "paid in total"
const PAID_LABEL = {
  get "/month"() { return tr("this month"); },
  get "/three"() { return tr("over 3 months"); },
  get "/thisyear"() { return tr("this year"); },
  get "/year"() { return tr("in total"); },
};

const sum = (list) => list.reduce((s, t) => s + t.amount, 0);

// Buckets: one per day for "this month", one per month otherwise.
function buildCashFlow(income, expenses, period) {
  const byDay = period === "/month";
  const keyOf = (d) => (byDay ? toInputDate(d) : toInputDate(d).slice(0, 7));
  const buckets = new Map();

  if (byDay) {
    const now = new Date();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= days; day++) {
      buckets.set(toInputDate(new Date(now.getFullYear(), now.getMonth(), day)), { inc: 0, exp: 0, sub: 0 });
    }
  }

  const add = (list, field) =>
    list.forEach((t) => {
      const k = keyOf(t.date);
      if (!buckets.has(k)) buckets.set(k, { inc: 0, exp: 0, sub: 0 });
      // subscriptions get their own bar segment so none goes unnoticed
      buckets.get(k)[field === "exp" && isSubscription(t) ? "sub" : field] += t.amount;
    });
  add(income, "inc");
  add(expenses, "exp");

  const keys = [...buckets.keys()].sort();
  const labels = keys.map((k) =>
    byDay
      ? String(Number(k.slice(8)))
      : new Date(`${k}-01T00:00:00`).toLocaleDateString(locale(), { month: "short", year: "2-digit" })
  );
  return {
    labels,
    income: keys.map((k) => buckets.get(k).inc),
    expenses: keys.map((k) => buckets.get(k).exp),
    subscriptions: keys.map((k) => buckets.get(k).sub),
  };
}

// "+12% vs last month": green when it's good news, red when it's bad.
function Delta({ current, previous, label, higherIsGood }) {
  if (!label || !previous) return null;
  const change = ((current - previous) / Math.abs(previous)) * 100;
  if (!Number.isFinite(change)) return null;
  const rounded = Math.round(change);
  const good = rounded === 0 ? null : (rounded > 0) === higherIsGood;
  const Icon = rounded >= 0 ? TrendingUp : TrendingDown;
  const tone = good === null ? "bg-canvas text-ink-muted" : good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700";
  return (
    <span className="mt-2 inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-ink-muted">
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
        <Icon className="h-3 w-3" />
        {rounded > 0 ? "+" : ""}
        {rounded}%
      </span>
      {tr("vs {label}", { label })}
    </span>
  );
}

function StatCard({ label, value, icon: Icon, tone, loading, sub, className = "" }) {
  return (
    <div className={`card p-4 sm:p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-32" />
      ) : (
        <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-[26px]">{value}</p>
      )}
      {!loading && sub && <div className="text-[13px] text-ink-muted">{sub}</div>}
    </div>
  );
}

const tooltipBase = {
  padding: 10,
  cornerRadius: 8,
  titleFont: { family: "Inter Variable", weight: "600" },
  bodyFont: { family: "Inter Variable" },
  boxPadding: 4,
};

const tooltipFor = (c) => ({ ...tooltipBase, backgroundColor: c.tooltip });

function Dashboard() {
  useTheme(); // charts redraw with the theme's colors
  const colors = chartColors();
  const { user } = useAuth();
  const modal = useTransactionModal();
  const [period, setPeriod] = useState("/month");
  // Everything is loaded once and filtered here, so the previous period can be compared.
  const all = useTransactions("/year");
  const { budgets } = useBudgets();
  const { loading, error, reload } = all;

  const income = useMemo(() => inPeriod(all.income, period), [all.income, period]);
  const expenses = useMemo(() => inPeriod(all.expenses, period), [all.expenses, period]);
  const prevIncome = useMemo(() => sum(inPeriod(all.income, period, 1)), [all.income, period]);
  const prevExpenses = useMemo(() => sum(inPeriod(all.expenses, period, 1)), [all.expenses, period]);

  const totalIncome = sum(income);
  const totalExpenses = sum(expenses);
  const balance = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : null;
  const periodPhrase = PERIOD_PHRASE[period];
  const compareLabel = COMPARE_LABEL[period];

  const flow = useMemo(() => buildCashFlow(income, expenses, period), [income, expenses, period]);

  const categories = useMemo(() => {
    const map = {};
    expenses.forEach((e) => {
      map[e.label || "Other"] = (map[e.label || "Other"] || 0) + e.amount;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount], i) => ({ name, amount, ...categoryMeta(name, i) }));
  }, [expenses]);

  // What each subscription cost over the period, by name (shown under "Subscriptions")
  const subTx = useMemo(() => expenses.filter(isSubscription), [expenses]);
  const hasSubs = subTx.length > 0;
  const subsPaid = sum(subTx);
  const subsByName = useMemo(() => {
    const map = {};
    // only those filed under "Subscriptions", so the lines add up to that category
    subTx.filter((t) => t.label === "Subscriptions").forEach((t) => {
      const name = t.name || t.note || tr("Unnamed");
      map[name] = (map[name] || 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [subTx]);
  // Top 5 categories, plus the subscriptions one if it is smaller
  const legend = useMemo(() => {
    const top = categories.slice(0, 5);
    const subs = categories.find((c) => c.name === "Subscriptions");
    return subs && !top.includes(subs) ? [...top, subs] : top;
  }, [categories]);

  const recent = useMemo(
    () => [...income, ...expenses].sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id).slice(0, 6),
    [income, expenses]
  );

  // Budgets are monthly, whatever period is selected.
  const monthSpent = useMemo(() => spentByCategory(inPeriod(all.expenses, "/month")), [all.expenses]);
  const budgetRows = useMemo(
    () =>
      budgets
        .map((b) => ({ ...b, spent: monthSpent[b.category] || 0 }))
        .sort((a, b) => b.spent / b.amount - a.spent / a.amount)
        .slice(0, 4),
    [budgets, monthSpent]
  );

  const isEmpty = !loading && income.length === 0 && expenses.length === 0;

  return (
    <>
      <PageHeader
        title={`${greeting()}${user?.name ? `, ${user.name}` : ""}`}
        subtitle={tr("Here's how your finances are looking.")}
        actions={
          <>
            <SegmentedControl options={PERIODS} value={period} onChange={setPeriod} />
            <button className="btn-primary" onClick={() => modal.add()} aria-label={tr("Add transaction")}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{tr("Add transaction")}</span>
              <Kbd>N</Kbd>
            </button>
          </>
        }
      />

      {error && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
          <button className="btn-secondary h-8" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" /> {tr("Retry")}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label={tr("Balance")}
          className="col-span-2 sm:col-span-1"
          value={formatCurrency(balance)}
          icon={PiggyBank}
          tone="bg-brand-50 text-brand-600"
          loading={loading}
          sub={<p className="mt-1">{savingsRate !== null ? tr("{n}% of income saved", { n: savingsRate }) : periodPhrase}</p>}
        />
        <StatCard
          label={tr("Income")}
          value={formatCurrency(totalIncome)}
          icon={ArrowDownLeft}
          tone="bg-emerald-50 text-emerald-600"
          loading={loading}
          sub={
            compareLabel && prevIncome ? (
              <Delta current={totalIncome} previous={prevIncome} label={compareLabel} higherIsGood />
            ) : (
              <p className="mt-1">{tr(income.length === 1 ? "1 transaction" : "{n} transactions", { n: income.length })}</p>
            )
          }
        />
        <StatCard
          label={tr("Expenses")}
          value={formatCurrency(totalExpenses)}
          icon={ArrowUpRight}
          tone="bg-rose-50 text-rose-600"
          loading={loading}
          sub={
            compareLabel && prevExpenses ? (
              <Delta current={totalExpenses} previous={prevExpenses} label={compareLabel} higherIsGood={false} />
            ) : (
              <p className="mt-1">{tr(expenses.length === 1 ? "1 transaction" : "{n} transactions", { n: expenses.length })}</p>
            )
          }
        />
      </div>

      <ForecastCard />

      {isEmpty ? (
        <div className="card mt-6">
          <EmptyState
            icon={BarChart3}
            title={period === "/year" ? tr("No transactions yet") : tr("No transactions {period}", { period: periodPhrase })}
            text={tr("Add your first income or expense and your charts will appear here.")}
            action={
              <button className="btn-primary" onClick={() => modal.add()}>
                <Plus className="h-4 w-4" /> {tr("Add a transaction")}
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            {/* CASH FLOW */}
            <section className="card p-5 sm:p-6 xl:col-span-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold tracking-tight">{tr("Cash flow")}</h2>
                <div className="flex items-center gap-4 text-[13px] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> {tr("Income")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> {tr("Expenses")}
                  </span>
                  {hasSubs && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-purple-500" /> {tr("Subscriptions")}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-5 h-72">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <Bar
                    data={{
                      labels: flow.labels,
                      datasets: [
                        { label: tr("Income"), data: flow.income, backgroundColor: "#10b981", borderRadius: 4, maxBarThickness: 18, stack: "in" },
                        { label: tr("Expenses"), data: flow.expenses, backgroundColor: "#fb7185", borderRadius: 4, maxBarThickness: 18, stack: "out" },
                        ...(hasSubs
                          ? [{ label: tr("Subscriptions"), data: flow.subscriptions, backgroundColor: "#a855f7", borderRadius: 4, maxBarThickness: 18, stack: "out" }]
                          : []),
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      interaction: { mode: "index", intersect: false },
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          ...tooltipFor(colors),
                          filter: (c) => c.raw > 0,
                          callbacks: { label: (c) => ` ${c.dataset.label}: ${formatCurrency(c.raw)}` },
                        },
                      },
                      scales: {
                        x: {
                          stacked: true,
                          grid: { display: false },
                          border: { display: false },
                          ticks: { color: colors.tick, font: { size: 11 }, maxRotation: 0, autoSkipPadding: 8 },
                        },
                        y: {
                          stacked: true,
                          beginAtZero: true,
                          border: { display: false },
                          grid: { color: colors.grid },
                          ticks: { color: colors.tick, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => formatCompactCurrency(v) },
                        },
                      },
                    }}
                  />
                )}
              </div>
            </section>

            {/* SPENDING BY CATEGORY */}
            <section className="card p-5 sm:p-6 xl:col-span-2">
              <h2 className="font-semibold tracking-tight">{tr("Spending by category")}</h2>
              {loading ? (
                <Skeleton className="mx-auto mt-6 h-40 w-40 rounded-full" />
              ) : categories.length === 0 ? (
                <EmptyState icon={Receipt} title={tr("No expenses")} text={tr("Nothing spent {period}.", { period: periodPhrase })} />
              ) : (
                <>
                  <div className="relative mx-auto mt-5 h-44 w-44">
                    <Doughnut
                      data={{
                        labels: categories.map((c) => categoryName(c.name)),
                        datasets: [
                          {
                            data: categories.map((c) => c.amount),
                            backgroundColor: categories.map((c) => c.color),
                            borderWidth: 2,
                            borderColor: colors.surface,
                            hoverOffset: 4,
                          },
                        ],
                      }}
                      options={{
                        cutout: "72%",
                        plugins: {
                          legend: { display: false },
                          tooltip: { ...tooltipFor(colors), callbacks: { label: (c) => ` ${formatCurrency(c.raw)}` } },
                        },
                      }}
                    />
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xs text-ink-muted">{tr("Spent")}</span>
                      <span className="text-lg font-semibold tabular-nums">{formatWholeCurrency(totalExpenses)}</span>
                    </div>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {legend.map((c) => (
                      <li key={c.name} className="text-sm">
                        <div className="flex items-center gap-3">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                          <span className="flex-1 truncate text-ink-soft">{categoryName(c.name)}</span>
                          <span className="text-ink-muted tabular-nums">
                            {Math.round((c.amount / totalExpenses) * 100)}%
                          </span>
                          <span className="w-24 text-right font-medium tabular-nums">{formatCurrency(c.amount)}</span>
                        </div>
                        {c.name === "Subscriptions" && subsByName.length > 0 && (
                          <ul className="ml-[5px] mt-2 space-y-1.5 border-l border-line pl-4">
                            {subsByName.map(([name, amount]) => (
                              <li key={name} className="flex items-center gap-3 text-[13px]">
                                <span className="flex-1 truncate text-ink-muted">{name}</span>
                                <span className="w-24 text-right tabular-nums text-ink-soft">{formatCurrency(amount)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          <SubscriptionsCard paid={subsPaid} periodLabel={PAID_LABEL[period]} />

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            {/* RECENT */}
            <section className="card overflow-hidden xl:col-span-3">
              <div className="flex items-center justify-between px-5 pb-2 pt-5 sm:px-6">
                <h2 className="font-semibold tracking-tight">{tr("Recent transactions")}</h2>
                <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
                  {tr("View all")} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              {loading ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {recent.map((tx) => (
                    <TransactionRow key={`${tx.type}-${tx.id}`} tx={tx} />
                  ))}
                </ul>
              )}
            </section>

            {/* BUDGETS */}
            <section className="card p-5 sm:p-6 xl:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold tracking-tight">{tr("Budgets this month")}</h2>
                <Link to="/budgets" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
                  {budgets.length ? tr("Manage") : tr("Set up")} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              {budgetRows.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title={tr("No budgets yet")}
                  text={tr("Set a monthly limit per category to keep your spending in check.")}
                />
              ) : (
                <div className="mt-5 space-y-5">
                  {budgetRows.map((b) => (
                    <BudgetProgress key={b.category} category={b.category} amount={b.amount} spent={b.spent} compact />
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

export default Dashboard;
