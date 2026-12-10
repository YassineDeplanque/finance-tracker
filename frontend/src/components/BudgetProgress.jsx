import { categoryMeta, categoryName } from "../lib/categories";
import { budgetStatus } from "../lib/useBudgets";
import { formatCurrency } from "../lib/format";
import { t } from "../i18n";

// One budget line: icon, name, "spent / budget", bar and what is left.
function BudgetProgress({ category, amount, spent, compact = false }) {
  const { icon: Icon, color } = categoryMeta(category);
  const { ratio, bar, text, tone } = budgetStatus(spent, amount);
  const left = amount - spent;

  return (
    <div>
      <div className="flex items-center gap-3">
        <span
          className={`grid shrink-0 place-items-center rounded-xl ${compact ? "h-8 w-8" : "h-10 w-10"}`}
          style={{ backgroundColor: `${color}14`, color }}
        >
          <Icon className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className={`truncate font-medium ${compact ? "text-sm" : "text-[15px]"}`}>{categoryName(category)}</p>
            <p className="shrink-0 text-[13px] tabular-nums text-ink-muted">
              <span className="font-medium text-ink">{formatCurrency(spent)}</span> / {formatCurrency(amount)}
            </p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eceef2]">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${bar}`}
              style={{ width: `${Math.min(ratio, 1) * 100}%` }}
            />
          </div>
          {!compact && (
            <p className={`mt-1.5 text-[13px] ${tone === "ok" ? "text-ink-muted" : text}`}>
              {left >= 0 ? t("{amount} left", { amount: formatCurrency(left) }) : t("{amount} over budget", { amount: formatCurrency(-left) })}
              {tone === "close" && ` · ${t("almost there")}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default BudgetProgress;
