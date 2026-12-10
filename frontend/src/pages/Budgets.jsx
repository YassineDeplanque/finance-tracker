import { useEffect, useMemo, useState } from "react";
import { Plus, Target, RefreshCw, Trash2 } from "lucide-react";
import { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import useTransactions from "../lib/useTransactions";
import useBudgets, { spentByCategory, budgetStatus } from "../lib/useBudgets";
import { EXPENSE_CATEGORIES, categoryMeta, categoryName } from "../lib/categories";
import { formatCurrency, inPeriod } from "../lib/format";
import BudgetProgress from "../components/BudgetProgress";
import { EmptyState, Field, Modal, PageHeader, Skeleton, Spinner } from "../components/ui";
import { t as tr, locale } from "../i18n";

function BudgetModal({ open, onClose, editing, preset, taken, suggested, onSave, onRemove }) {
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError({});
    setBusy(false);
    setCategory(editing?.category || preset || "");
    setAmount(editing ? String(editing.amount).replace(".", ",") : "");
  }, [open, editing, preset]);

  const submit = async (e) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(/\s/g, "").replace(",", "."));
    const found = {};
    if (!category) found.category = tr("Pick a category.");
    if (!(value > 0)) found.amount = tr("Enter a monthly amount greater than 0.");
    setError(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const ok = await onSave(category, value);
    if (!ok) setBusy(false);
  };

  const hint = category && suggested[category];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing || preset ? tr("{category} budget", { category: categoryName(editing?.category || preset) }) : tr("New budget")}
      description={tr("A monthly spending limit. It resets on the 1st of every month.")}
      footer={
        <>
          {editing && (
            <button
              type="button"
              className="btn-icon mr-auto hover:bg-rose-50 hover:text-rose-600"
              onClick={() => onRemove(editing.category)}
              aria-label={tr("Remove budget")}
              title={tr("Remove budget")}
            >
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr("Cancel")}
          </button>
          <button type="submit" form="budget-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner />}
            {tr("Save budget")}
          </button>
        </>
      }
    >
      <form id="budget-form" onSubmit={submit} className="space-y-5" noValidate>
        {!editing && !preset && (
          <Field label={tr("Category")} error={error.category}>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {EXPENSE_CATEGORIES.filter((c) => !taken.includes(c)).map((c) => {
                const { icon: Icon, color } = categoryMeta(c);
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-[12px] font-medium transition-colors ${
                      active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-ink-soft hover:bg-canvas"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" style={{ color }} />
                    <span className="w-full truncate text-center">{categoryName(c)}</span>
                  </button>
                );
              })}
            </div>
          </Field>
        )}

        <Field
          label={tr("Monthly limit")}
          htmlFor="budget-amount"
          error={error.amount}
          hint={hint ? tr("You spent {amount} on {category} last month.", { amount: formatCurrency(hint), category: categoryName(category) }) : null}
        >
          <div className="relative">
            <input
              id="budget-amount"
              inputMode="decimal"
              autoFocus={!!(editing || preset)}
              placeholder={tr("0.00")}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`input h-14 pr-10 text-2xl font-semibold tabular-nums ${error.amount ? "input-error" : ""}`}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl text-ink-faint">€</span>
          </div>
        </Field>
      </form>
    </Modal>
  );
}

function Budgets() {
  const toast = useToast();
  const { budgets, loading: loadingBudgets, error, reload, save, remove } = useBudgets();
  // All transactions: this month's spending, plus last month's as a suggestion.
  const { expenses, loading: loadingTx } = useTransactions("/year");
  const [modal, setModal] = useState(null); // { editing? }

  const loading = loadingBudgets || loadingTx;
  const spent = useMemo(() => spentByCategory(inPeriod(expenses, "/month")), [expenses]);
  const lastMonth = useMemo(() => spentByCategory(inPeriod(expenses, "/month", 1)), [expenses]);

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + (spent[b.category] || 0), 0);
  const overall = budgetStatus(totalSpent, totalBudget);
  const unbudgeted = Object.entries(spent)
    .filter(([c]) => !budgets.some((b) => b.category === c))
    .sort((a, b) => b[1] - a[1]);

  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const monthName = now.toLocaleDateString(locale(), { month: "long" });

  const handleSave = async (category, amount) => {
    try {
      await save(category, amount);
      toast.success(tr("{category} budget saved", { category: categoryName(category) }));
      setModal(null);
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err));
      return false;
    }
  };

  const handleRemove = async (category) => {
    const previous = budgets.find((b) => b.category === category);
    try {
      await remove(category);
      setModal(null);
      toast.success(tr("{category} budget removed", { category: categoryName(category) }), {
        action: { label: tr("Undo"), onClick: () => handleSave(previous.category, previous.amount) },
      });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title={tr("Budgets")}
        subtitle={tr("Set a monthly limit per category and see how you're doing.")}
        actions={
          budgets.length > 0 && budgets.length < EXPENSE_CATEGORIES.length && (
            <button className="btn-primary" onClick={() => setModal({})}>
              <Plus className="h-4 w-4" /> {tr("New budget")}
            </button>
          )
        }
      />

      {error ? (
        <div className="card">
          <EmptyState icon={RefreshCw} title={tr("Couldn't load budgets")} text={error} action={<button className="btn-secondary" onClick={reload}>{tr("Try again")}</button>} />
        </div>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title={tr("No budgets yet")}
            text={tr("Pick the categories you want to keep an eye on and set a monthly limit for each one.")}
            action={
              <button className="btn-primary" onClick={() => setModal({})}>
                <Plus className="h-4 w-4" /> {tr("Create a budget")}
              </button>
            }
          />
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          <section className="card mb-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-ink-muted">{monthName} · {tr(daysLeft === 1 ? "1 day left" : "{n} days left", { n: daysLeft })}</p>
                <p className="mt-1 text-[26px] font-semibold tracking-tight tabular-nums">
                  {formatCurrency(totalSpent)}
                  <span className="text-base font-normal text-ink-muted"> {tr("of {amount}", { amount: formatCurrency(totalBudget) })}</span>
                </p>
              </div>
              <p className={`text-sm font-medium ${overall.tone === "ok" ? "text-ink-soft" : overall.text}`}>
                {totalBudget - totalSpent >= 0
                  ? tr("{amount} left to spend", { amount: formatCurrency(totalBudget - totalSpent) })
                  : tr("{amount} over your budgets", { amount: formatCurrency(totalSpent - totalBudget) })}
              </p>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#eceef2]">
              <div className={`h-full rounded-full ${overall.bar}`} style={{ width: `${Math.min(overall.ratio, 1) * 100}%` }} />
            </div>
          </section>

          {/* BUDGETS */}
          <div className="grid gap-4 md:grid-cols-2">
            {budgets.map((b) => (
              <button
                key={b.category}
                type="button"
                onClick={() => setModal({ editing: b })}
                className="card p-5 text-left transition-shadow hover:shadow-pop"
              >
                <BudgetProgress category={b.category} amount={b.amount} spent={spent[b.category] || 0} />
              </button>
            ))}
          </div>

          {/* SPENDING WITHOUT A BUDGET */}
          {unbudgeted.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-semibold text-ink-soft">{tr("Spending without a budget this month")}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {unbudgeted.map(([category, amount]) => {
                  const { icon: Icon, color } = categoryMeta(category);
                  const canBudget = EXPENSE_CATEGORIES.includes(category);
                  return (
                    <button
                      key={category}
                      type="button"
                      disabled={!canBudget}
                      onClick={() => setModal({ preset: category })}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pl-2 pr-3 text-sm shadow-card transition-colors enabled:hover:border-brand-300 enabled:hover:bg-brand-50 disabled:cursor-default"
                      title={canBudget ? tr("Set a budget for {category}", { category: categoryName(category) }) : undefined}
                    >
                      <Icon className="h-4 w-4" style={{ color }} />
                      <span className="font-medium">{categoryName(category)}</span>
                      <span className="tabular-nums text-ink-muted">{formatCurrency(amount)}</span>
                      {canBudget && <Plus className="h-3.5 w-3.5 text-ink-faint" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      <BudgetModal
        open={!!modal}
        onClose={() => setModal(null)}
        editing={modal?.editing || null}
        preset={modal?.preset || null}
        taken={budgets.map((b) => b.category)}
        suggested={lastMonth}
        onSave={handleSave}
        onRemove={handleRemove}
      />
    </>
  );
}

export default Budgets;
