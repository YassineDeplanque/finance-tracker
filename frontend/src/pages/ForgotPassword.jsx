import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, KeyRound, Mail, MailCheck } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import AuthLayout from "../components/AuthLayout";
import RecoveryKeyCard from "../components/RecoveryKeyCard";
import { Field, PasswordInput, SegmentedControl, Spinner } from "../components/ui";
import { t } from "../i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const ErrorBox = ({ children }) => (
  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
    {children}
  </div>
);

// Email me a link
function EmailForm({ email, setEmail, onUseKey }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setError(t("Enter a valid email address."));
    setLoading(true);
    setError("");
    try {
      await api.post("/user/forgot", { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-4 text-sm text-ink-muted">
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
          <MailCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            {t("If an account exists for {email}, we've sent a link to choose a new password. It works for 30 minutes.", { email: email.trim() })}
          </p>
        </div>
        <p>{t("Nothing after a few minutes? Check your spam folder, or use your recovery key instead.")}</p>
        <button type="button" onClick={onUseKey} className="btn-secondary h-11 w-full">
          <KeyRound className="h-4 w-4" />
          {t("Use my recovery key")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error && <ErrorBox>{error}</ErrorBox>}
      <Field label={t("Email")} htmlFor="f-email">
        <input
          id="f-email"
          type="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="input"
        />
      </Field>
      <button type="submit" className="btn-primary h-11 w-full" disabled={loading}>
        {loading && <Spinner />}
        {loading ? t("Sending…") : t("Email me a link")}
      </button>
    </form>
  );
}

// Use my recovery key
function KeyForm({ email, setEmail }) {
  const [key, setKey] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [newKey, setNewKey] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!EMAIL_RE.test(email.trim())) found.email = t("Enter a valid email address.");
    if (!key.trim()) found.key = t("Enter your recovery key.");
    if (password.length < MIN_PASSWORD) found.password = t("Use at least {n} characters.", { n: MIN_PASSWORD });
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setError("");
    try {
      const res = await api.post("/user/reset/key", { email: email.trim(), key, password });
      setNewKey(res.data.recoveryKey);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (newKey) {
    return (
      <div className="space-y-5">
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {t("Your password has been changed. Your old recovery key no longer works: here is your new one.")}
        </p>
        <RecoveryKeyCard recoveryKey={newKey} email={email.trim()} />
        <Link to="/signin" className="btn-primary h-11 w-full">
          {t("Sign in")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error && <ErrorBox>{error}</ErrorBox>}
      <Field label={t("Email")} htmlFor="k-email" error={errors.email}>
        <input
          id="k-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className={`input ${errors.email ? "input-error" : ""}`}
        />
      </Field>
      <Field label={t("Recovery key")} htmlFor="k-key" error={errors.key} hint={t("It starts with BT-, given when you signed up.")}>
        <input
          id="k-key"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="BT-XXXXX-XXXXX-XXXXX-XXXXX"
          className={`input font-mono uppercase ${errors.key ? "input-error" : ""}`}
        />
      </Field>
      <Field label={t("New password")} htmlFor="k-password" error={errors.password} hint={t("At least {n} characters.", { n: MIN_PASSWORD })}>
        <PasswordInput
          id="k-password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={!!errors.password}
        />
      </Field>
      <button type="submit" className="btn-primary h-11 w-full" disabled={loading}>
        {loading && <Spinner />}
        {loading ? t("Saving…") : t("Change my password")}
      </button>
    </form>
  );
}

function ForgotPassword() {
  const [mode, setMode] = useState("email");
  const [email, setEmail] = useState("");

  return (
    <AuthLayout
      title={t("Forgot your password?")}
      subtitle={t("Get a link by email, or use the recovery key you saved when you signed up.")}
      footer={
        <>
          {t("Remembered it?")}{" "}
          <Link to="/signin" className="font-medium text-brand-600 hover:text-brand-700">
            {t("Sign in")}
          </Link>
        </>
      }
    >
      <div className="mb-6">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "email", label: t("Email link"), icon: <Mail className="h-4 w-4" /> },
            { value: "key", label: t("Recovery key"), icon: <KeyRound className="h-4 w-4" /> },
          ]}
        />
      </div>
      {mode === "email" ? (
        <EmailForm email={email} setEmail={setEmail} onUseKey={() => setMode("key")} />
      ) : (
        <KeyForm email={email} setEmail={setEmail} />
      )}
    </AuthLayout>
  );
}

export default ForgotPassword;
