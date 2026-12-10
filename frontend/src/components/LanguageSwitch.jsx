import { useEffect, useRef, useState } from "react";
import { Check, Languages } from "lucide-react";
import { LANGUAGES, setLang, t, useLang } from "../i18n";

// Small language picker: an icon with the current code, opening a short menu.
function LanguageSwitch({ align = "right", className = "" }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold uppercase text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
        aria-label={t("Language")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Languages className="h-[18px] w-[18px]" />
        {lang}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute top-full z-50 mt-1 w-40 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-pop animate-fade-in ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === l.code}
              onClick={() => {
                setOpen(false);
                setLang(l.code);
              }}
              className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-canvas"
            >
              {l.label}
              {lang === l.code && <Check className="h-4 w-4 text-brand-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default LanguageSwitch;
