import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";
import { t } from "../i18n";

// Monthly budgets per expense category: [{ category, amount }]
export default function useBudgets() {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const res = await api.get("/budget");
      setBudgets(res.data.map((b) => ({ category: b.category, amount: Number(b.amount) })));
    } catch (err) {
      setError(apiErrorMessage(err, t("Couldn't load your budgets.")));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Budgets changed elsewhere (budgets page → alerts)
  useEffect(() => {
    window.addEventListener("budgets:changed", reload);
    return () => window.removeEventListener("budgets:changed", reload);
  }, [reload]);

  const save = async (category, amount) => {
    await api.put("/budget", { category, amount });
    window.dispatchEvent(new Event("budgets:changed"));
  };

  const remove = async (category) => {
    await api.delete(`/budget/${encodeURIComponent(category)}`);
    window.dispatchEvent(new Event("budgets:changed"));
  };

  return { budgets, loading, error, reload, save, remove };
}

// Spending per category: { Dining: 45, ... }
export const spentByCategory = (expenses) =>
  expenses.reduce((acc, e) => {
    acc[e.label] = (acc[e.label] || 0) + e.amount;
    return acc;
  }, {});

// Progress of one budget, with a colour that turns amber at 80% and red when over.
export function budgetStatus(spent, amount) {
  const ratio = amount > 0 ? spent / amount : 0;
  if (ratio > 1) return { ratio, bar: "bg-rose-500", text: "text-rose-600", tone: "over" };
  if (ratio >= 0.8) return { ratio, bar: "bg-amber-500", text: "text-amber-600", tone: "close" };
  return { ratio, bar: "bg-emerald-500", text: "text-emerald-600", tone: "ok" };
}
