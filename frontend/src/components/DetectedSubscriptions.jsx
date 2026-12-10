import { useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { useInsights } from "../context/InsightsContext";
import { useToast } from "../context/ToastContext";
import { apiErrorMessage } from "../api/axios";
import { formatCurrency, formatDate } from "../lib/format";
import { dayToDate, saveRecurring } from "../lib/recurring";
import { Spinner } from "./ui";
import { categoryName } from "../lib/categories";
import { t } from "../i18n";

// "Netflix looks like a subscription": same merchant, same amount, every month.
function DetectedSubscriptions() {
  const insights = useInsights();
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  if (!insights?.detected?.length) return null;

  const track = async (d) => {
    setBusy(d.key);
    try {
      await saveRecurring({
        kind: d.kind,
        name: d.name,
        label: d.label,
        amount: d.amount,
        frequency: "monthly",
        start_date: d.next,
        backfill: false,
        link_ids: d.ids,
      });
      toast.success(t("{name} is now tracked · next on {date}", { name: d.name, date: formatDate(dayToDate(d.next)) }));
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card mb-6 overflow-hidden border-brand-200">
      <div className="flex items-start gap-3 bg-brand-50/60 px-5 py-4">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <div>
          <h2 className="font-semibold">{t("Found in your transactions")}</h2>
          <p className="text-sm text-ink-muted">
            {t("These come back every month for about the same amount. Track them to see them coming and spot price rises.")}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-line">
        {insights.detected.map((d) => (
          <li key={d.key} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{d.name}</p>
              <p className="text-[13px] text-ink-muted">
                {t("{amount} a month", { amount: formatCurrency(d.amount) })} · {t("{n} payments", { n: d.count })} · {categoryName(d.label)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                className="btn-ghost h-9 px-3 text-[13px]"
                onClick={() => insights.dismiss(`suggest-${d.key}`)}
                disabled={busy === d.key}
              >
                <X className="h-4 w-4" /> {t("Not recurring")}
              </button>
              <button className="btn-primary h-9 px-3 text-[13px]" onClick={() => track(d)} disabled={!!busy}>
                {busy === d.key ? <Spinner /> : <Check className="h-4 w-4" />} {t("Track it")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default DetectedSubscriptions;
