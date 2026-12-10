import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Copy, Repeat, Trash2 } from "lucide-react";
import { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { formatDate, toInputDate } from "../lib/format";
import { dayToDate, saveRecurring } from "../lib/recurring";
import { saveTransaction } from "../lib/transactionApi";
import { notifyTransactionsChanged } from "../lib/useTransactions";
import CategoryGrid from "./CategoryGrid";
import { getLang, t } from "../i18n";
import { Field, Modal, SegmentedControl, Spinner } from "./ui";

const INCOME_SUGGESTIONS = ["Salary", "Freelance", "Refund", "Gift", "Investments"];
const NOTE_MAX = 255;

// amounts can come back with float noise from old data: show them as "36,90" (fr) or "36.90" (en)
const decimalSign = () => (getLang() === "fr" ? "," : ".");
const amountText = (n) => Number(n).toFixed(2).replace(".", decimalSign());

const REPEAT_OPTIONS = [
  { value: "", get label() { return t("Never"); } },
  { value: "weekly", get label() { return t("Weekly"); } },
  { value: "monthly", get label() { return t("Monthly"); } },
  { value: "yearly", get label() { return t("Yearly"); } },
];
const EVERY = {
  get weekly() { return t("every week"); },
  get monthly() { return t("every month"); },
  get yearly() { return t("every year"); },
};

const formFrom = (tx, keepDate) => ({
  repeat: "",
  type: tx.type,
  amount: amountText(tx.amount),
  label: tx.label,
  name: tx.name || "",
  note: tx.note || "",
  date: keepDate ? toInputDate(tx.date) : toInputDate(),
});

/**
 * Add, edit or duplicate a transaction.
 * - transaction: edit that income / expense
 * - template:    create a new one prefilled from it, dated today
 * - neither:     empty form (defaultType picks income or expense)
 */
function TransactionModal({ open, onClose, transaction = null, template = null, defaultType = "expense", onDelete, onDuplicate }) {
  const toast = useToast();
  const navigate = useNavigate();
  const editing = !!transaction;
  const [form, setForm] = useState(() => ({ type: defaultType, amount: "", label: "", name: "", note: "", date: toInputDate(), repeat: "" }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSaving(false);
    if (transaction) setForm(formFrom(transaction, true));
    else if (template) setForm(formFrom(template, false));
    else setForm({ type: defaultType || "expense", amount: "", label: "", name: "", note: "", date: toInputDate(), repeat: "" });
  }, [open, transaction, template, defaultType]);

  const isIncome = form.type === "income";
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(String(form.amount).replace(/\s/g, "").replace(",", "."));
    const found = {};
    if (!amount || amount <= 0) found.amount = t("Enter an amount greater than 0.");
    if (!form.label.trim()) found.label = isIncome ? t("Where does this money come from?") : t("Pick a category.");
    if (!form.date) found.date = t("Pick a date.");
    if (form.repeat && !editing && !form.name.trim()) found.name = t("Name it so you can spot it, e.g. Netflix.");
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    if (form.repeat && !editing) return saveAsRecurring(amount);
    try {
      await saveTransaction(
        { type: form.type, amount, label: form.label.trim(), date: form.date, note: form.note.trim(), name: form.name },
        editing ? transaction.id : null
      );
      toast.success(editing ? t("Transaction updated") : isIncome ? t("Income added") : t("Expense added"));
      notifyTransactionsChanged();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setSaving(false);
    }
  };

  // "Repeat" picked: create a recurring payment; the server adds this first
  // transaction itself if its date has come.
  const saveAsRecurring = async (amount) => {
    const label = form.label.trim();
    const note = form.note.trim();
    const kind = isIncome ? "income" : label === "Subscriptions" ? "subscription" : "bill";
    try {
      const { recurring } = await saveRecurring({
        kind,
        name: form.name.trim().slice(0, 100),
        label,
        amount,
        frequency: form.repeat,
        start_date: form.date,
        note: note === form.name.trim() ? "" : note, // don't repeat the name
        backfill: true,
      });
      toast.success(t("{name} repeats {every} · next on {date}", { name: recurring.name, every: EVERY[form.repeat], date: formatDate(dayToDate(recurring.next_date)) }), {
        action: { label: t("View"), onClick: () => navigate("/recurring") },
      });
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
      title={editing ? t("Edit transaction") : template ? t("Duplicate transaction") : t("New transaction")}
      footer={
        <>
          {editing && (
            <div className="mr-auto flex gap-1">
              {onDelete && (
                <button
                  type="button"
                  className="btn-icon hover:bg-rose-50 hover:text-rose-600"
                  onClick={() => onDelete(transaction)}
                  aria-label={t("Delete")}
                  title={t("Delete")}
                >
                  <Trash2 className="h-[18px] w-[18px]" />
                </button>
              )}
              {onDuplicate && (
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => onDuplicate(transaction)}
                  aria-label={t("Duplicate")}
                  title={t("Duplicate")}
                >
                  <Copy className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button type="submit" form="transaction-form" className="btn-primary" disabled={saving}>
            {saving && <Spinner />}
            {editing ? t("Save") : form.repeat ? t("Add recurring") : t("Add transaction")}
          </button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {editing && transaction.recurring_id && transaction.name && (
          <div className="flex items-center gap-3 rounded-xl bg-brand-50 px-3.5 py-3 text-[13px] text-brand-800">
            <Repeat className="h-4 w-4 shrink-0" />
            <p className="flex-1">
              <span className="font-semibold">{transaction.name}</span> · {t("added automatically. Changes here only affect this payment.")}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/recurring");
              }}
              className="inline-flex shrink-0 items-center gap-1 font-medium hover:underline"
            >
              {t("Manage")} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {!editing && (
          <SegmentedControl
            value={form.type}
            onChange={(type) => {
              setForm((f) => ({ ...f, type, label: "" }));
              setErrors({});
            }}
            options={[
              { value: "expense", label: t("Expense"), icon: <ArrowUpRight className="h-4 w-4" /> },
              { value: "income", label: t("Income"), icon: <ArrowDownLeft className="h-4 w-4" /> },
            ]}
          />
        )}

        <Field label={t("Amount")} htmlFor="tx-amount" error={errors.amount}>
          <div className="relative">
            <input
              id="tx-amount"
              inputMode="decimal"
              autoFocus
              placeholder={`0${decimalSign()}00`}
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
          <Field label={t("Source")} htmlFor="tx-source" error={errors.label}>
            <input
              id="tx-source"
              placeholder={t("e.g. Salary")}
              value={form.label}
              onChange={set("label")}
              className={`input ${errors.label ? "input-error" : ""}`}
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {INCOME_SUGGESTIONS.map((key) => t(key)).map((s) => (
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
          <Field label={t("Category")} error={errors.label}>
            <CategoryGrid value={form.label} onChange={(label) => setForm((f) => ({ ...f, label }))} />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-[minmax(0,180px)_1fr]">
          <Field label={t("Date")} htmlFor="tx-date" error={errors.date}>
            <input
              id="tx-date"
              type="date"
              value={form.date}
              onChange={set("date")}
              className={`input ${errors.date ? "input-error" : ""}`}
            />
          </Field>
          <Field label={t("Note")} htmlFor="tx-note">
            <input
              id="tx-note"
              value={form.note}
              maxLength={NOTE_MAX}
              onChange={set("note")}
              placeholder={t("Optional")}
              className="input"
            />
          </Field>
        </div>

        {!editing && (
          <Field
            label={t("Repeat")}
            hint={
              form.repeat
                ? t("Added automatically {every} from this date. Manage it in Recurring.", { every: EVERY[form.repeat] })
                : null
            }
          >
            <SegmentedControl
              value={form.repeat}
              onChange={(repeat) =>
                setForm((f) => ({
                  ...f,
                  repeat,
                  // start from the note ("Netflix") or the income source
                  name: f.name || (repeat ? (isIncome ? f.label : f.note).trim() : ""),
                }))
              }
              options={REPEAT_OPTIONS}
              size="sm"
            />
          </Field>
        )}

        {!editing && form.repeat && (
          <Field label={t("Name")} htmlFor="tx-name" error={errors.name} hint={t("Shown on every payment and in your charts.")}>
            <input
              id="tx-name"
              value={form.name}
              maxLength={100}
              onChange={set("name")}
              placeholder={isIncome ? t("e.g. Salary") : t("e.g. Netflix, Rent")}
              className={`input ${errors.name ? "input-error" : ""}`}
            />
          </Field>
        )}
      </form>
    </Modal>
  );
}

export default TransactionModal;
