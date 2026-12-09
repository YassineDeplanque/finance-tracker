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
  // The API's "/year" routes return every transaction, not just this year.
  { value: "/year", label: "All time" },
];
