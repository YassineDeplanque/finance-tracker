import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { t } from "../i18n";

const ToastContext = createContext(() => {});

let nextId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  // options.action = { label, onClick } shows a button (e.g. "Undo")
  const toast = useCallback(
    (message, type = "success", options = {}) => {
      const id = ++nextId;
      setToasts((list) => [...list, { id, message, type, action: options.action }]);
      setTimeout(() => dismiss(id), options.duration || (options.action ? 8000 : 3500));
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (m, o) => toast(m, "success", o),
      error: (m, o) => toast(m, "error", o),
    }),
    [toast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl bg-night px-4 py-3 text-sm text-white shadow-pop dark:bg-[#2a2f3a] animate-slide-up"
          >
            {item.type === "error" ? (
              <AlertCircle className="h-[18px] w-[18px] shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-emerald-400" />
            )}
            <span className="flex-1">{item.message}</span>
            {item.action && (
              <button
                type="button"
                onClick={() => {
                  dismiss(item.id);
                  item.action.onClick();
                }}
                className="rounded-md px-2 py-1 font-semibold text-brand-300 hover:bg-white/10 hover:text-white"
              >
                {item.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="text-white/60 hover:text-white"
              aria-label={t("Dismiss")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
