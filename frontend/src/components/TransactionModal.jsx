import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { EXPENSE_CATEGORIES, categoryMeta } from "../lib/categories";
import { toInputDate } from "../lib/format";
import { Field, Modal, SegmentedControl, Spinner } from "./ui";

const INCOME_SUGGESTIONS = ["Salary", "Freelance", "Refund", "Gift", "Investments"];

const emptyForm = (type) => ({ type, amount: "", label: "", date: toInputDate() });

/**
 * Add or edit a transaction.
 * - transaction = null  -> create (defaultType picks income or expense)
 * - transaction = {...} -> edit that income / expense
 */
function TransactionModal({ open, onClose, onSaved, transaction = null, defaultType = "expense" }) {
  const toast = useToast();
  const editing = !!transaction;
  const [form, setForm] = useState(emptyForm(defaultType));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSaving(false);
    setForm(
      transaction
        ? {
            type: transaction.type,
            // amounts are stored as FLOAT: 36.9 comes back as 36.900001525878906
            amount: Number(transaction.amount).toFixed(2).replace(".", ","),
            label: transaction.label,
            date: toInputDate(transaction.date),
          }
        : emptyForm(defaultType)
    );
  }, [open, transaction, defaultType]);

  const isIncome = form.type === "income";
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(String(form.amount).replace(",", "."));
    const found = {};
    if (!amount || amount <= 0) found.amount = "Enter an amount greater than 0.";
    if (!form.label.trim()) found.label = isIncome ? "Where does this money come from?" : "Pick a category.";
    if (!form.date) found.date = "Pick a date.";
    setErrors(found);
    if (Object.keys(found).length) return;

    const resource = isIncome ? "income" : "expenses";
    const body = isIncome
      ? { amount, source: form.label.trim(), date: form.date }
      : { amount, category: form.label, date: form.date };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/transaction/${resource}/${transaction.id}`, body);
      } else {
        await api.post(`/transaction/${resource}`, body);
      }
      toast.success(editing ? "Transaction updated" : isIncome ? "Income added" : "Expense added");
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit transaction" : "New transaction"}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="transaction-form" className="btn-primary" disabled={saving}>
            {saving && <Spinner />}
            {editing ? "Save changes" : "Add transaction"}
          </button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {!editing && (
          <SegmentedControl
            value={form.type}
            onChange={(type) => {
              setForm((f) => ({ ...f, type, label: "" }));
              setErrors({});
            }}
            options={[
              { value: "expense", label: "Expense", icon: <ArrowUpRight className="h-4 w-4" /> },
              { value: "income", label: "Income", icon: <ArrowDownLeft className="h-4 w-4" /> },
            ]}
          />
        )}

        <Field label="Amount" htmlFor="tx-amount" error={errors.amount}>
          <div className="relative">
            <input
              id="tx-amount"
              inputMode="decimal"
              autoFocus
              placeholder="0,00"
              value={form.amount}
              onChange={set("amount")}
              className={`input h-14 pr-10 text-2xl font-semibold tabular-nums ${errors.amount ? "input-error" : ""}`}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl text-ink-faint">
              €
            </span>
          </div>
        </Field>

        {isIncome ? (
          <Field label="Source" htmlFor="tx-source" error={errors.label}>
            <input
              id="tx-source"
              placeholder="e.g. Salary"
              value={form.label}
              onChange={set("label")}
              className={`input ${errors.label ? "input-error" : ""}`}
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {INCOME_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, label: s }))}
                  className={`rounded-full border px-3 py-1 text-[13px] transition-colors ${
                    form.label === s
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-line text-ink-soft hover:bg-canvas"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </Field>
        ) : (
          <Field label="Category" error={errors.label}>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {EXPENSE_CATEGORIES.map((c) => {
                const { icon: Icon, color } = categoryMeta(c);
                const active = form.label === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, label: c }))}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-[12px] font-medium transition-colors ${
                      active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-ink-soft hover:bg-canvas"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" style={{ color }} />
                    <span className="w-full truncate text-center">{c}</span>
                  </button>
                );
              })}
            </div>
          </Field>
        )}

        <Field label="Date" htmlFor="tx-date" error={errors.date}>
          <input
            id="tx-date"
            type="date"
            value={form.date}
            onChange={set("date")}
            className={`input ${errors.date ? "input-error" : ""}`}
          />
        </Field>
      </form>
    </Modal>
  );
}

export default TransactionModal;
