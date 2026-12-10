import { EXPENSE_CATEGORIES, categoryMeta, categoryName } from "../lib/categories";

// Expense category picker (icon tiles).
function CategoryGrid({ value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {EXPENSE_CATEGORIES.map((c) => {
        const { icon: Icon, color } = categoryMeta(c);
        const active = value === c;
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-pressed={active}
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
  );
}

export default CategoryGrid;
