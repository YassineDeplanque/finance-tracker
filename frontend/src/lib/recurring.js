import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";
import { notifyTransactionsChanged } from "./useTransactions";
import { t } from "../i18n";

export const KIND_OPTIONS = [
  { value: "subscription", get label() { return t("Subscription"); } },
  { value: "bill", get label() { return t("Bill"); } },
  { value: "income", get label() { return t("Income"); } },
];

export const KIND_SECTIONS = [
  { kind: "subscription", get title() { return t("Subscriptions"); }, get empty() { return t("Netflix, Spotify, gym…"); } },
  { kind: "bill", get title() { return t("Bills"); }, get empty() { return t("Rent, electricity, internet, insurance…"); } },
  { kind: "income", get title() { return t("Income"); }, get empty() { return t("Salary, rent received, allowance…"); } },
];

export const FREQUENCY_OPTIONS = [
  { value: "weekly", get label() { return t("Weekly"); } },
  { value: "monthly", get label() { return t("Monthly"); } },
  { value: "yearly", get label() { return t("Yearly"); } },
];

export const PER = {
  get weekly() { return t("week"); },
  get monthly() { return t("month"); },
  get yearly() { return t("year"); },
};

// One click presets: name + category (names shown and saved in the current language: t(name))
export const SUGGESTIONS = {
  subscription: [
    ["Netflix", "Subscriptions"],
    ["Spotify", "Subscriptions"],
    ["Disney+", "Subscriptions"],
    ["Amazon Prime", "Subscriptions"],
    ["iCloud", "Subscriptions"],
    ["Gym", "Health"],
  ],
  bill: [
    ["Rent", "Housing"],
    ["Electricity", "Bills & Utilities"],
    ["Internet", "Bills & Utilities"],
    ["Phone", "Bills & Utilities"],
    ["Insurance", "Bills & Utilities"],
    ["Public transport", "Transport"],
  ],
  income: [
    ["Salary", null],
    ["Rent received", null],
    ["Allowance", null],
  ],
};

export const defaultCategory = (kind) => (kind === "subscription" ? "Subscriptions" : "");

// ---------- dates ("YYYY-MM-DD", same rules as the server) ----------

const pad = (n) => String(n).padStart(2, "0");
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const todayDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Local Date for display (new Date("2026-12-15") would be UTC midnight)
export const dayToDate = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (day, n) => {
  const d = dayToDate(day);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function occurrence(start, frequency, n) {
  const [y, m, d] = start.split("-").map(Number);
  if (frequency === "weekly") {
    const date = new Date(Date.UTC(y, m - 1, d + 7 * n));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }
  const total = m - 1 + (frequency === "yearly" ? 12 * n : n);
  const year = y + Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${pad(month)}-${pad(Math.min(d, daysInMonth(year, month)))}`;
}

// Payment dates of a schedule between two days (inclusive), at most `max`.
export function datesBetween(start, frequency, from, to, max = 500) {
  const out = [];
  for (let n = 0; out.length < max; n++) {
    const date = occurrence(start, frequency, n);
    if (date > to) break;
    if (date >= from) out.push(date);
  }
  return out;
}

// What it costs (or brings) per month on average
export const monthlyAmount = ({ amount, frequency }) =>
  frequency === "weekly" ? (amount * 52) / 12 : frequency === "yearly" ? amount / 12 : amount;

export const isEnded = (r) => !!r.end_date && r.next_date > r.end_date;
export const isRunning = (r) => r.active && !isEnded(r);

// Payments due in the next `days` days, soonest first.
export function upcoming(rules, days = 30) {
  const from = todayDay();
  const to = addDays(from, days);
  return rules
    .filter(isRunning)
    .flatMap((r) =>
      datesBetween(r.start_date, r.frequency, r.next_date, r.end_date && r.end_date < to ? r.end_date : to, 10).map(
        (date) => ({ rule: r, date })
      )
    )
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// ---------- API ----------

const normalise = (r) => ({ ...r, amount: Number(r.amount), note: r.note || "" });

export default function useRecurring() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const res = await api.get("/recurring");
      setRules(res.data.map(normalise));
    } catch (err) {
      setError(apiErrorMessage(err, t("Couldn't load your recurring payments.")));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // A recurring payment made from the transaction dialog also shows up here.
  useEffect(() => {
    window.addEventListener("transactions:changed", reload);
    return () => window.removeEventListener("transactions:changed", reload);
  }, [reload]);

  return { rules, loading, error, reload };
}

// Each call returns { created } (transactions added right away); lists reload.
export async function saveRecurring(values, id = null) {
  const res = id ? await api.put(`/recurring/${id}`, values) : await api.post("/recurring", values);
  notifyTransactionsChanged();
  return res.data;
}

export async function setRecurringActive(id, active) {
  const res = await api.patch(`/recurring/${id}/active`, { active });
  notifyTransactionsChanged();
  return res.data;
}

export async function deleteRecurring(id) {
  await api.delete(`/recurring/${id}`);
  notifyTransactionsChanged();
}

// Adds what is due; returns how many transactions were added.
export async function runRecurring() {
  const res = await api.post("/recurring/run");
  if (res.data.created > 0) notifyTransactionsChanged();
  return res.data.created || 0;
}

// ---------- subscriptions in charts ----------

// A transaction that is a subscription: added by one, or filed under "Subscriptions".
export const isSubscription = (tx) =>
  tx.type !== "income" && (tx.recurringKind === "subscription" || tx.label === "Subscriptions");

// Distinct colours so every subscription can be told apart in a chart.
export const SUBSCRIPTION_COLORS = [
  "#a855f7", "#ec4899", "#6366f1", "#14b8a6", "#f97316",
  "#0ea5e9", "#eab308", "#ef4444", "#22c55e", "#8b5cf6",
];
export const subscriptionColor = (i) => SUBSCRIPTION_COLORS[i % SUBSCRIPTION_COLORS.length];

// Days from today to a "YYYY-MM-DD" day (0 = today).
export const daysUntil = (day) =>
  Math.round((dayToDate(day) - dayToDate(todayDay())) / 86400000);

export const dueLabel = (day) => {
  const n = daysUntil(day);
  if (n <= 0) return t("Today");
  if (n === 1) return t("Tomorrow");
  return t("In {n} days", { n });
};
