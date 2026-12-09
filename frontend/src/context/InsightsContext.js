import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import useTransactions from "../lib/useTransactions";
import useRecurring from "../lib/recurring";
import useBudgets from "../lib/useBudgets";
import { buildAlerts, detectSubscriptions, forecastMonth } from "../lib/insights";

const InsightsContext = createContext(null);

// Dismissed alerts / suggestions are remembered on this device, per account.
function useDismissed(userId) {
  const key = `bt:dismissed:${userId || "anon"}`;
  const [ids, setIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    try {
      setIds(new Set(JSON.parse(localStorage.getItem(key) || "[]")));
    } catch {
      setIds(new Set());
    }
  }, [key]);
  const dismiss = useCallback(
    (...more) =>
      setIds((prev) => {
        const next = new Set([...prev, ...more]);
        localStorage.setItem(key, JSON.stringify([...next].slice(-300)));
        return next;
      }),
    [key]
  );
  return [ids, dismiss];
}

// Everything is loaded once for the signed-in area and shared by the bell,
// the dashboard and the recurring page.
export function InsightsProvider({ children }) {
  const { user } = useAuth();
  const all = useTransactions("/year");
  const recurring = useRecurring();
  const { budgets } = useBudgets();
  const [dismissed, dismiss] = useDismissed(user?.id);

  const value = useMemo(() => {
    const ready = !all.loading && !recurring.loading;
    const forecast = ready ? forecastMonth({ income: all.income, expenses: all.expenses, rules: recurring.rules }) : null;
    const detected = ready
      ? detectSubscriptions(all.expenses, recurring.rules).filter((d) => !dismissed.has(`suggest-${d.key}`))
      : [];
    const alerts = ready
      ? buildAlerts({ income: all.income, expenses: all.expenses, budgets, rules: recurring.rules, forecast, detected }).filter(
          (a) => !dismissed.has(a.id)
        )
      : [];
    return { ready, all, rules: recurring.rules, budgets, forecast, detected, alerts, dismiss };
  }, [all, recurring.loading, recurring.rules, budgets, dismissed, dismiss]);

  return <InsightsContext.Provider value={value}>{children}</InsightsContext.Provider>;
}

export const useInsights = () => useContext(InsightsContext);
