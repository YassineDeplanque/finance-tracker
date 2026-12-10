import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Upload } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { EXPENSE_CATEGORIES, categoryName } from "../lib/categories";
import { Skeleton } from "./ui";
import { t } from "../i18n";

// What the app learnt from your imports: "TRUC MUCHE → Shopping"
function ImportRules() {
  const toast = useToast();
  const [rules, setRules] = useState(null);

  const load = useCallback(() => {
    api
      .get("/import/rules")
      .then((res) => setRules(res.data))
      .catch((err) => {
        setRules([]);
        toast.error(apiErrorMessage(err));
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const change = async (rule, category) => {
    if (!category.trim() || category === rule.category) return;
    setRules((list) => list.map((r) => (r.id === rule.id ? { ...r, category } : r)));
    try {
      await api.put(`/import/rules/${rule.id}`, { category });
      toast.success(`${rule.keyword} → ${rule.type === "income" ? category : categoryName(category)}`);
    } catch (err) {
      toast.error(apiErrorMessage(err));
      load();
    }
  };

  const remove = async (rule) => {
    setRules((list) => list.filter((r) => r.id !== rule.id));
    try {
      await api.delete(`/import/rules/${rule.id}`);
      toast.success(t("{keyword} forgotten", { keyword: rule.keyword }));
    } catch (err) {
      toast.error(apiErrorMessage(err));
      load();
    }
  };

  if (!rules) return <Skeleton className="h-24 w-full" />;
  if (rules.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        {t("Nothing yet. When you change a category while")}{" "}
        <Link to="/import" className="inline-flex items-center gap-1 font-medium text-brand-600 hover:text-brand-700">
          <Upload className="h-3.5 w-3.5" /> {t("importing a statement")}
        </Link>
        {t(", it's remembered here for the next imports.")}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {rules.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
            <p className="truncate font-mono text-[13px] font-medium">{r.keyword}</p>
            <p className="text-[12px] text-ink-muted">{r.type === "income" ? t("Income") : t("Expense")} · {t("label contains this word")}</p>
          </div>
          {r.type === "income" ? (
            <input
              className="input h-9 min-w-0 flex-1 text-sm sm:w-44 sm:flex-none"
              defaultValue={r.category}
              onBlur={(e) => change(r, e.target.value.trim())}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              aria-label={t("Source for {keyword}", { keyword: r.keyword })}
            />
          ) : (
            <select className="input h-9 min-w-0 flex-1 text-sm sm:w-44 sm:flex-none" value={r.category} onChange={(e) => change(r, e.target.value)} aria-label={t("Category for {keyword}", { keyword: r.keyword })}>
              {[...new Set([...EXPENSE_CATEGORIES, r.category])].map((c) => (
                <option key={c} value={c}>
                  {categoryName(c)}
                </option>
              ))}
            </select>
          )}
          <button className="btn-icon h-9 w-9 hover:bg-rose-50 hover:text-rose-600" onClick={() => remove(r)} aria-label={t("Forget {keyword}", { keyword: r.keyword })} title={t("Forget")}>
            <Trash2 className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default ImportRules;
