import { Pencil, Trash2 } from "lucide-react";
import { categoryMeta, incomeMeta } from "../lib/categories";
import { formatCurrency, formatDate } from "../lib/format";

function TransactionRow({ tx, onEdit, onDelete, showDate = true }) {
  const isIncome = tx.type === "income";
  const { icon: Icon, color } = isIncome ? incomeMeta : categoryMeta(tx.label);

  return (
    <li className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas/60 sm:px-5">
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
        style={{ backgroundColor: `${color}14`, color }}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{tx.label}</p>
        <p className="text-[13px] text-ink-muted">
          {isIncome ? "Income" : "Expense"}
          {showDate && ` · ${formatDate(tx.date)}`}
        </p>
      </div>

      <p
        className={`shrink-0 text-[15px] font-semibold tabular-nums ${
          isIncome ? "text-emerald-600" : "text-ink"
        }`}
      >
        {isIncome ? "+" : "−"}
        {formatCurrency(tx.amount)}
      </p>

      {(onEdit || onDelete) && (
        <div className="flex shrink-0 gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          {onEdit && (
            <button className="btn-icon" onClick={() => onEdit(tx)} aria-label={`Edit ${tx.label}`}>
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {onDelete && (
            <button
              className="btn-icon hover:bg-rose-50 hover:text-rose-600"
              onClick={() => onDelete(tx)}
              aria-label={`Delete ${tx.label}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export default TransactionRow;
