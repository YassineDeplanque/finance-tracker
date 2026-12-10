// What the app can tell from the data it already has: end-of-month forecast,
// subscriptions hidden in the history, and alerts worth a look.
import { formatCurrency, toInputDate } from "./format";
import { merchantKey } from "./bankImport";
import {
  addDays,
  datesBetween,
  isRunning,
  isSubscription,
  occurrence,
  todayDay,
} from "./recurring";
import { budgetStatus, spentByCategory } from "./useBudgets";
import { categoryName } from "./categories";
import { t as tr, locale } from "../i18n";

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (t) => toInputDate(t.date);
const monthOf = (day) => day.slice(0, 7);
const sum = (list) => list.reduce((s, t) => s + t.amount, 0);
const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export const monthLabel = (ym, style = "long") =>
  new Date(`${ym}-01T12:00:00`).toLocaleDateString(locale(), { month: style, year: "numeric" });

// Month alone: "November" / "novembre"
export const monthName = (ym) => new Date(`${ym}-01T12:00:00`).toLocaleDateString(locale(), { month: "long" });

export const shiftMonth = (ym, n) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

// Who a transaction is with: "Netflix", "Carrefour City"… (empty when unknown)
const merchantOf = (t) => t.name || t.note || "";

// ---------------------------------------------------------------------------
// 1. End-of-month forecast

/**
 * Where the month should end:
 * - now:        income − expenses so far this month
 * - planned:    recurring payments still to come before the 1st (rent, salary…)
 * - everyday:   other spending for the days left, at the usual daily pace of
 *               the last 3 full months (this month's pace when there's no history:
 *               one big purchase early in the month would skew it)
 */
export function forecastMonth({ income, expenses, rules }) {
  const today = todayDay();
  const month = monthOf(today);
  const [y, m] = month.split("-").map(Number);
  const lastDay = `${month}-${pad(new Date(y, m, 0).getDate())}`;
  const dayNumber = Number(today.slice(8));
  const daysLeft = Number(lastDay.slice(8)) - dayNumber;

  const inMonth = (t) => monthOf(dayOf(t)) === month && dayOf(t) <= today;
  const inc = income.filter(inMonth);
  const exp = expenses.filter(inMonth);
  const now = sum(inc) - sum(exp);

  const upcoming = rules
    .filter(isRunning)
    .flatMap((r) => {
      const to = r.end_date && r.end_date < lastDay ? r.end_date : lastDay;
      return datesBetween(r.start_date, r.frequency, addDays(today, 1), to, 10)
        .filter((d) => d >= r.next_date)
        .map((date) => ({ rule: r, date, amount: r.kind === "income" ? r.amount : -r.amount }));
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const planned = upcoming.reduce((s, u) => s + u.amount, 0);

  // everyday spending = what wasn't added by a recurring payment
  const everydaySoFar = sum(exp.filter((t) => !t.recurring_id));
  const past = [1, 2, 3]
    .map((n) => {
      const d = new Date(y, m - 1 - n, 1);
      const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const list = expenses.filter((t) => monthOf(dayOf(t)) === ym);
      return list.length ? sum(list.filter((t) => !t.recurring_id)) / new Date(y, m - n, 0).getDate() : null;
    })
    .filter((v) => v !== null);
  const usual = past.length > 0;
  const perDay = usual ? past.reduce((s, v) => s + v, 0) / past.length : dayNumber >= 3 ? everydaySoFar / dayNumber : 0;
  const everyday = -perDay * daysLeft;

  return {
    month,
    daysLeft,
    now,
    planned,
    upcoming,
    everyday,
    perDay,
    usual,
    afterPlanned: now + planned,
    projected: now + planned + everyday,
    hasData: inc.length + exp.length + upcoming.length > 0,
  };
}

// ---------------------------------------------------------------------------
// 2. Subscriptions hiding in the history

/**
 * Same merchant, about the same amount, about once a month, at least 3 times,
 * the last one recently, and not tracked as a recurring payment yet.
 */
export function detectSubscriptions(expenses, rules) {
  const today = todayDay();
  const known = new Set(rules.map((r) => merchantKey(r.name)).filter(Boolean));
  const groups = {};
  expenses
    .filter((t) => !t.recurring_id && merchantOf(t))
    .forEach((t) => {
      const key = merchantKey(merchantOf(t));
      if (!key || known.has(key)) return;
      (groups[key] = groups[key] || []).push(t);
    });

  const found = [];
  Object.entries(groups).forEach(([key, list]) => {
    if (list.length < 3) return;
    const sorted = [...list].sort((a, b) => (dayOf(a) < dayOf(b) ? -1 : 1));
    // one per month: keep the series of the last 6
    const recent = sorted.slice(-6);
    const gaps = recent.slice(1).map((t, i) => daysBetween(dayOf(recent[i]), dayOf(t)));
    const lastGaps = gaps.slice(-2);
    if (lastGaps.length < 2 || !lastGaps.every((g) => g >= 25 && g <= 36)) return;
    const amounts = recent.slice(-3).map((t) => t.amount);
    const mid = median(amounts);
    if (!amounts.every((a) => Math.abs(a - mid) <= Math.max(1, mid * 0.15))) return;
    const last = recent[recent.length - 1];
    if (daysBetween(dayOf(last), today) > 40) return;

    found.push({
      key,
      name: merchantOf(last).slice(0, 100),
      amount: last.amount,
      label: last.label,
      kind: last.label === "Subscriptions" ? "subscription" : "bill",
      count: list.length,
      last: dayOf(last),
      next: occurrence(dayOf(last), "monthly", 1),
      ids: list.map((t) => t.id),
    });
  });
  return found.sort((a, b) => b.amount - a.amount);
}

// ---------------------------------------------------------------------------
// 3. Alerts

/**
 * Each alert: { id, tone: "danger" | "warning" | "info", kind, title, text, to }.
 * Ids are stable, so a dismissed alert stays dismissed.
 */
export function buildAlerts({ income, expenses, budgets, rules, forecast, detected }) {
  const today = todayDay();
  const month = monthOf(today);
  const alerts = [];

  // Budgets
  const spent = spentByCategory(expenses.filter((t) => monthOf(dayOf(t)) === month));
  budgets.forEach((b) => {
    const s = spent[b.category] || 0;
    const { tone } = budgetStatus(s, b.amount);
    if (tone === "over") {
      alerts.push({
        id: `budget-over-${month}-${b.category}`,
        tone: "danger",
        kind: "budget",
        title: tr("{category} budget exceeded", { category: categoryName(b.category) }),
        text: tr("{spent} spent of {budget} this month.", { spent: formatCurrency(s), budget: formatCurrency(b.amount) }),
        to: "/budgets",
      });
    } else if (tone === "close") {
      alerts.push({
        id: `budget-close-${month}-${b.category}`,
        tone: "warning",
        kind: "budget",
        title: tr("{category} budget almost used", { category: categoryName(b.category) }),
        text: tr("{spent} of {budget}, {left} left.", { spent: formatCurrency(s), budget: formatCurrency(b.amount), left: formatCurrency(b.amount - s) }),
        to: "/budgets",
      });
    }
  });

  // Forecast in the red
  if (forecast?.hasData && forecast.projected < 0 && forecast.daysLeft > 0) {
    alerts.push({
      id: `forecast-${month}`,
      tone: "danger",
      kind: "forecast",
      title: tr("This month may end in the red"),
      text: tr("Around {amount} at the end of the month at this pace.", { amount: formatCurrency(forecast.projected) }),
      to: "/dashboard",
    });
  }

  // Price rises: same merchant, last payment higher than the one before
  const series = {};
  expenses
    .filter((t) => merchantOf(t) && (isSubscription(t) || t.recurring_id))
    .forEach((t) => {
      const key = merchantKey(merchantOf(t));
      if (key) (series[key] = series[key] || []).push(t);
    });
  Object.values(series).forEach((list) => {
    if (list.length < 2) return;
    const sorted = [...list].sort((a, b) => (dayOf(a) < dayOf(b) ? -1 : 1));
    const last = sorted[sorted.length - 1];
    const prev = sorted[sorted.length - 2];
    if (daysBetween(dayOf(last), today) > 45 || daysBetween(dayOf(prev), dayOf(last)) > 400) return;
    if (last.amount <= prev.amount * 1.01) return;
    const pct = Math.round(((last.amount - prev.amount) / prev.amount) * 100);
    const name = merchantOf(last);
    alerts.push({
      id: `price-${merchantKey(name)}-${dayOf(last)}`,
      tone: "warning",
      kind: "price",
      title: tr("{name} went up", { name }),
      text: `${formatCurrency(prev.amount)} → ${formatCurrency(last.amount)} (+${pct}%).`,
      to: "/recurring",
    });
  });

  // Unusual expense: much bigger than usual in its category
  const since = addDays(today, -7);
  const history = addDays(today, -120);
  expenses
    .filter((t) => !t.recurring_id && dayOf(t) >= since && dayOf(t) <= today && t.amount >= 50)
    .forEach((t) => {
      const usual = expenses
        .filter((o) => o.label === t.label && o.id !== t.id && dayOf(o) >= history && dayOf(o) < dayOf(t))
        .map((o) => o.amount);
      if (usual.length < 4) return;
      const typical = median(usual);
      if (t.amount < typical * 3) return;
      alerts.push({
        id: `unusual-${t.id}`,
        tone: "warning",
        kind: "unusual",
        title: tr("Unusual {category} expense", { category: categoryName(t.label).toLowerCase() }),
        text: merchantOf(t)
          ? tr("{amount} at {merchant}, usually about {typical}.", { amount: formatCurrency(t.amount), merchant: merchantOf(t), typical: formatCurrency(typical) })
          : tr("{amount}, usually about {typical}.", { amount: formatCurrency(t.amount), typical: formatCurrency(typical) }),
        to: "/transactions",
      });
    });

  // Charged in the next 2 days
  rules
    .filter((r) => isRunning(r) && r.kind !== "income")
    .forEach((r) => {
      const days = daysBetween(today, r.next_date);
      if (days < 1 || days > 2) return;
      alerts.push({
        id: `due-${r.id}-${r.next_date}`,
        tone: "info",
        kind: "due",
        title: days === 1 ? tr("{name} tomorrow", { name: r.name }) : tr("{name} in 2 days", { name: r.name }),
        text: tr("{amount} will be added on its due date.", { amount: formatCurrency(r.amount) }),
        to: "/recurring",
      });
    });

  // Subscriptions found in the history
  if (detected?.length) {
    alerts.push({
      id: `detected-${detected.map((d) => d.key).sort().join("+")}`,
      tone: "info",
      kind: "detected",
      title: detected.length === 1 ? tr("{name} looks like a subscription", { name: detected[0].name }) : tr("{n} possible subscriptions found", { n: detected.length }),
      text: tr("Track them to see them coming and spot price rises."),
      to: "/recurring",
    });
  }

  // Last month's recap, the first days of the month
  const prevMonth = (() => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  })();
  if (Number(today.slice(8)) <= 7 && [...income, ...expenses].some((t) => monthOf(dayOf(t)) === prevMonth)) {
    alerts.push({
      id: `recap-${prevMonth}`,
      tone: "info",
      kind: "recap",
      title: tr("Your {month} recap is ready", { month: monthName(prevMonth) }),
      text: tr("Where your money went last month, in one page."),
      to: `/recap?month=${prevMonth}`,
    });
  }

  const order = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.tone] - order[b.tone]);
}
