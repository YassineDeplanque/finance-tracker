import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Bell, CalendarClock, CheckCheck, Info, Sparkles, TrendingUp, X } from "lucide-react";
import { useInsights } from "../context/InsightsContext";
import { t } from "../i18n";

const ICONS = { budget: AlertTriangle, forecast: AlertTriangle, price: TrendingUp, unusual: Info, due: CalendarClock, detected: Sparkles, recap: Sparkles };
const TONES = {
  danger: "bg-rose-50 text-rose-600",
  warning: "bg-amber-50 text-amber-600",
  info: "bg-brand-50 text-brand-600",
};

// Bell with what deserves a look: budgets, price rises, unusual spending…
function AlertsBell({ align = "left" }) {
  const insights = useInsights();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const alerts = insights?.alerts || [];
  const urgent = alerts.some((a) => a.tone !== "info");

  useEffect(() => {
    if (!open) return;
    const close = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        className="btn-icon relative"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${t("Alerts")}${alerts.length ? ` (${alerts.length})` : ""}`}
        title={t("Alerts")}
        aria-expanded={open}
      >
        <Bell className="h-[18px] w-[18px]" />
        {alerts.length > 0 && (
          <span
            className={`absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold text-white ${
              urgent ? "bg-rose-500" : "bg-brand-600"
            }`}
          >
            {alerts.length > 9 ? "9+" : alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:top-11 sm:w-96 ${
            align === "left" ? "sm:left-0" : "sm:right-0"
          }`}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">{t("Alerts")}</p>
            {alerts.length > 0 && (
              <button
                className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-muted hover:text-ink"
                onClick={() => insights.dismiss(...alerts.map((a) => a.id))}
              >
                <CheckCheck className="h-4 w-4" /> {t("Clear all")}
              </button>
            )}
          </div>
          {alerts.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-muted">{t("All good: nothing needs your attention.")}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {alerts.map((a) => {
                const Icon = ICONS[a.kind] || Info;
                return (
                  <li key={a.id} className="group flex items-start gap-3 px-4 py-3 hover:bg-canvas/60">
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONES[a.tone]}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        setOpen(false);
                        navigate(a.to);
                      }}
                    >
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-[13px] text-ink-muted">{a.text}</p>
                    </button>
                    <button
                      className="btn-icon h-7 w-7 shrink-0"
                      onClick={() => insights.dismiss(a.id)}
                      aria-label={t("Dismiss")}
                      title={t("Dismiss")}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default AlertsBell;
