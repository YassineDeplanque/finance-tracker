const currency = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

const compactCurrency = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatCurrency = (value) => currency.format(Number(value) || 0);

const wholeCurrency = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export const formatWholeCurrency = (value) => wholeCurrency.format(Math.round(Number(value) || 0));

export const formatCompactCurrency = (value) =>
  compactCurrency.format(Number(value) || 0);

export const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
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
  { value: "/month", label: "This month" },
  { value: "/three", label: "3 months" },
  { value: "/thisyear", label: "This year" },
  // The API's "/year" routes return every transaction.
  { value: "/year", label: "All time" },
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
  return list.filter((t) => {
    const d = new Date(t.date);
    return d >= start && (open || d < end);
  });
}

export const COMPARE_LABEL = {
  "/month": "last month",
  "/three": "previous 3 months",
  "/thisyear": "last year",
};
