import { Moon, Sun } from "lucide-react";
import { t } from "../i18n";
import { setThemeChoice, useTheme } from "../theme";

// Small light / dark switch. Until it is used the app follows the device
// (Settings > Appearance can go back to that).
function ThemeSwitch({ className = "" }) {
  const { theme } = useTheme();
  const dark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("Dark mode")}
      title={t("Dark mode")}
      onClick={() => setThemeChoice(dark ? "light" : "dark")}
      className={`group inline-flex h-9 items-center rounded-lg px-1.5 transition-colors hover:bg-canvas ${className}`}
    >
      <span className="relative inline-flex h-5 w-9 items-center rounded-full bg-track ring-1 ring-inset ring-line transition-colors group-hover:ring-ink-faint/40">
        <span
          className={`grid h-4 w-4 place-items-center rounded-full bg-surface text-ink-muted shadow-sm transition-transform duration-200 ${
            dark ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        >
          {dark ? <Moon className="h-2.5 w-2.5" /> : <Sun className="h-2.5 w-2.5" />}
        </span>
      </span>
    </button>
  );
}

export default ThemeSwitch;
