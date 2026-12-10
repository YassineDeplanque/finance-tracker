import { Copy, Repeat, Trash2 } from "lucide-react";
import { categoryMeta, categoryName, incomeMeta } from "../lib/categories";
import { formatCurrency, formatDate } from "../lib/format";
import { useTransactionModal } from "../context/TransactionModalContext";
import { t } from "../i18n";

// Click a row to edit it. Duplicate / delete shortcuts appear on hover (desktop);
// on mobile they live in the edit dialog.
function TransactionRow({ tx, showDate = true, actions = true }) {
  const modal = useTransactionModal();
  const isIncome = tx.type === "income";
  const { icon: Icon, color } = isIncome ? incomeMeta : categoryMeta(tx.label);
  // Recurring payments are titled by their own name ("Netflix"), with the category below.
  const title = tx.name || (isIncome ? tx.label : categoryName(tx.label));
  const details = [isIncome ? t("Income") : t("Expense"), tx.name && !isIncome && categoryName(tx.label), showDate && formatDate(tx.date), tx.note]
    .filter(Boolean)
    .join(" · ");

  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn(tx);
  };

  return (
    <li
      className="group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas/60 sm:px-5"
      onClick={() => modal.edit(tx)}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && modal.edit(tx)}
      tabIndex={0}
      role="button"
      aria-label={t("Edit {title}, {amount}", { title, amount: formatCurrency(tx.amount) })}
    >
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
        style={{ backgroundColor: `${color}14`, color }}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[15px] font-medium">
          <span className="truncate">{title}</span>
          {tx.recurring_id && (
            <span title={t("Added automatically from a recurring payment")} className="shrink-0 text-ink-faint">
              <Repeat className="h-3.5 w-3.5" aria-label={t("Recurring")} />
            </span>
          )}
        </p>
        <p className="truncate text-[13px] text-ink-muted">{details}</p>
      </div>

      <p
        className={`shrink-0 text-[15px] font-semibold tabular-nums ${
          isIncome ? "text-emerald-600" : "text-ink"
        }`}
      >
        {isIncome ? "+" : "−"}
        {formatCurrency(tx.amount)}
      </p>

      {actions && (
        <div className="hidden shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:flex">
          <button className="btn-icon" onClick={stop(modal.duplicate)} aria-label={t("Duplicate {title}", { title })} title={t("Duplicate")}>
            <Copy className="h-4 w-4" />
          </button>
          <button
            className="btn-icon hover:bg-rose-50 hover:text-rose-600"
            onClick={stop(modal.remove)}
            aria-label={t("Delete {title}", { title })}
            title={t("Delete")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </li>
  );
}

export default TransactionRow;
