import { locale, t } from "../i18n";

// Amounts in euros and dates, in the format of the chosen language
// (fr: "1 234,50 €", "10 déc. 2026" · en: "€1,234.50", "10 Dec 2026").
const formatters = {};
const formatter = (name, options) => {
  const key = `${locale()}:${name}`;
  return (formatters[key] ||= new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR", ...options }));
};

export const formatCurrency = (value) => formatter("full").format(Number(value) || 0);

export const formatWholeCurrency = (value) =>
  formatter("whole", { maximumFractionDigits: 0 }).format(Math.round(Number(value) || 0));

export const formatCompactCurrency = (value) =>
  formatter("compact", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value) || 0);

export const formatDate = (value) =>
  new Date(value).toLocaleDateString(locale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Local YYYY-MM-DD, as expected by <input type="date"> and the API.
export const toInputDate = (value = new Date()) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

export const PERIODS = [
  { value: "/month", get label() { return t("This month"); } },
  { value: "/three", get label() { return t("3 months"); } },
  { value: "/thisyear", get label() { return t("This year"); } },
  // The API's "/year" routes return every transaction.
  { value: "/year", get label() { return t("All time"); } },
];

// Start (inclusive) and end (exclusive) of a period, shifted back by `offset`
// whole periods (offset 1 = the period just before). Matches the API filters.
export function periodRange(period, offset = 0, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === "/month") return [new Date(y, m - offset, 1), new Date(y, m - offset + 1, 1)];
  if (period === "/three") return [new Date(y, m - 2 - 3 * offset, 1), new Date(y, m + 1 - 3 * offset, 1)];
  if (period === "/thisyear") return [new Date(y - offset, 0, 1), new Date(y - offset + 1, 0, 1)];
  return null; // all time
}

// Transactions dated inside the period. Like the API, the current
// "3 months" period has no upper bound (it keeps future dates).
export function inPeriod(list, period, offset = 0) {
  const range = periodRange(period, offset);
  if (!range) return offset === 0 ? list : [];
  const [start, end] = range;
  const open = period === "/three" && offset === 0;
  return list.filter((tx) => {
    const d = new Date(tx.date);
    return d >= start && (open || d < end);
  });
}

// "vs last month"… (getters: read in the current language)
// The period inside a sentence: "Nothing spent {period}."
export const PERIOD_PHRASE = {
  get "/month"() { return t("this month"); },
  get "/three"() { return t("over the last 3 months"); },
  get "/thisyear"() { return t("this year"); },
  get "/year"() { return t("so far"); },
};

export const COMPARE_LABEL = {
  get "/month"() { return t("last month"); },
  get "/three"() { return t("previous 3 months"); },
  get "/thisyear"() { return t("last year"); },
};
