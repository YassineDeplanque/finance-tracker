import { useState } from "react";
import { Check, Copy, Download, KeyRound } from "lucide-react";
import { t } from "../i18n";

// Shows a recovery key once, with copy and download. With `confirm`, the
// continue button only unlocks once the user ticks "I've saved it".
function RecoveryKeyCard({ recoveryKey, email, onContinue, continueLabel = t("Continue"), confirm = true }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(!confirm);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the key stays selectable on screen */
    }
  };

  const download = () => {
    const text = [
      t("BlueTrack recovery key"),
      "",
      email ? t("Account: {email}", { email }) : null,
      t("Key: {key}", { key: recoveryKey }),
      "",
      t("Use it on the sign in page (Forgot password?) to choose a new password if you forget yours. Keep it somewhere safe and private."),
      "",
    ].filter((l) => l !== null).join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "bluetrack-recovery-key.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-brand-700">
          <KeyRound className="h-4 w-4" />
          {t("Your recovery key")}
        </div>
        <p className="mt-3 select-all break-all rounded-xl bg-surface px-3 py-3 text-center font-mono text-[15px] font-semibold tracking-wide ring-1 ring-brand-100">
          {recoveryKey}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={copy} className="btn-secondary h-10">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? t("Copied") : t("Copy")}
          </button>
          <button type="button" onClick={download} className="btn-secondary h-10">
            <Download className="h-4 w-4" />
            {t("Download")}
          </button>
        </div>
      </div>

      <p className="text-sm text-ink-muted">
        {t("If you forget your password, this key lets you choose a new one. It's shown only once: save it in a password manager or a safe place.")}
      </p>

      {confirm && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={saved}
            onChange={(e) => setSaved(e.target.checked)}
            className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
          />
          {t("I've saved my recovery key")}
        </label>
      )}

      {onContinue && (
        <button type="button" onClick={onContinue} className="btn-primary h-11 w-full" disabled={!saved}>
          {continueLabel}
        </button>
      )}
    </div>
  );
}

export default RecoveryKeyCard;
