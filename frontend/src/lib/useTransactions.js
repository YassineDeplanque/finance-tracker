import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage } from "../api/axios";
import { t } from "../i18n";

const CHANGED = "transactions:changed";

// Tell every mounted list to reload (after an add, edit, delete or undo).
export const notifyTransactionsChanged = () => window.dispatchEvent(new Event(CHANGED));

// name: the subscription / bill that added it ("Netflix"), when there is one.
// Its note starts with that name, so the rest of the note is kept as `note`.
const normalise = (rows, type, labelKey) =>
  rows.map((r) => {
    const name = r.recurring_name || "";
    let note = r.note || "";
    if (name && note.startsWith(name)) note = note.slice(name.length).replace(/^\s*·\s*/, "");
    return { ...r, type, label: r[labelKey], amount: Number(r.amount), note, name, recurringKind: r.recurring_kind || null };
  });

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
      setError(apiErrorMessage(err, t("Couldn't load your transactions.")));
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
