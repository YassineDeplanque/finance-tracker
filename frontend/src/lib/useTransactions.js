import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";

const CHANGED = "transactions:changed";

// Tell every mounted list to reload (after an add, edit, delete or undo).
export const notifyTransactionsChanged = () => window.dispatchEvent(new Event(CHANGED));

const normalise = (rows, type, labelKey) =>
  rows.map((r) => ({ ...r, type, label: r[labelKey], amount: Number(r.amount), note: r.note || "" }));

// Loads income and expenses for a period ("/month", "/three", "/thisyear", "/year" = all).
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
      setIncome(normalise(inc.data, "income", "source"));
      setExpenses(normalise(exp.data, "expense", "category"));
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

  useEffect(() => {
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);

  const totalIncome = income.reduce((s, i) => s + i.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  return { income, expenses, totalIncome, totalExpenses, loading, error, reload };
}
