import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Loader2, X } from "lucide-react";
import { t } from "../i18n";

export function LogoMark({ className = "h-8 w-8" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <path
        d="M8 20.5l5-5 3.5 3.5L24 11.5"
        fill="none"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="11.5" r="2" fill="white" />
    </svg>
  );
}

export function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight text-ink">BlueTrack</span>
    </span>
  );
}

export function Spinner({ className = "h-4 w-4" }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-[13px] text-rose-600">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-ink-muted">{hint}</p>
      )}
    </div>
  );
}

export function PasswordInput({ id, value, onChange, invalid, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        className={`input pr-11 ${invalid ? "input-error" : ""}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 btn-icon"
        aria-label={visible ? t("Hide password") : t("Show password")}
      >
        {visible ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="ml-1 hidden rounded-md border border-white/25 bg-white/15 px-1.5 py-px font-sans text-[11px] font-medium leading-4 lg:inline-block">
      {children}
    </kbd>
  );
}

export function SegmentedControl({ options, value, onChange, size = "md" }) {
  const pad = size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-9 px-2.5 text-[13px] sm:px-3 sm:text-sm";
  return (
    <div className="inline-flex min-w-0 max-w-full overflow-x-auto rounded-xl bg-[#eceef2] p-1 [scrollbar-width:none]" role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`${pad} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-all ${
              active ? "bg-white text-ink shadow-card" : "text-ink-muted hover:text-ink"
            }`}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, footer, size = "max-w-md" }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[92dvh] w-full ${size} flex-col rounded-t-3xl bg-white shadow-pop animate-slide-up sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-6">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1" aria-label={t("Close")}>
            <X className="h-5 w-5" />
          </button>
        </div>
        {/* Long forms scroll; title and buttons stay visible */}
        {children ? <div className="min-h-0 overflow-y-auto px-6 pb-6 pt-5">{children}</div> : <div className="h-5 shrink-0" />}
        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-canvas text-ink-muted">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-ink-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-lg bg-[#eceef2] ${className}`} />;
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex min-w-0 items-center gap-2 [&>*]:shrink-0 [&>[role=tablist]]:shrink">{actions}</div>}
    </div>
  );
}
