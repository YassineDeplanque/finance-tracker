import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";

// Loads income and expenses for a period, normalised into one list.
export default function useTransactions(period) {
  const [income, setIncome] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const [inc, exp] = await Promise.all([
        api.get(`/transaction/income${period}`),
        api.get(`/transaction/expenses${period}`),
      ]);
      setIncome(inc.data.map((i) => ({ ...i, type: "income", label: i.source, amount: Number(i.amount) })));
      setExpenses(exp.data.map((e) => ({ ...e, type: "expense", label: e.category, amount: Number(e.amount) })));
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't load your transactions."));
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  const totalIncome = income.reduce((s, i) => s + i.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  return { income, expenses, totalIncome, totalExpenses, loading, error, reload };
}
