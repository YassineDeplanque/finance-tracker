import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import AuthLayout from "../components/AuthLayout";
import { Field, PasswordInput, Spinner } from "../components/ui";
import { t } from "../i18n";

const MIN_PASSWORD = 8;

// Opened from the link in the reset email: /reset-password?token=…
function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (password.length < MIN_PASSWORD) found.password = t("Use at least {n} characters.", { n: MIN_PASSWORD });
    else if (confirm !== password) found.confirm = t("The two passwords don't match.");
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setError("");
    try {
      await api.post("/user/reset", { token, password });
      setDone(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const footer = (
    <Link to="/forgot-password" className="font-medium text-brand-600 hover:text-brand-700">
      {t("Ask for a new link")}
    </Link>
  );

  if (!token) {
    return (
      <AuthLayout title={t("This link is incomplete")} subtitle={t("Open the link from the email again, or ask for a new one.")} footer={footer}>
        <Link to="/forgot-password" className="btn-primary h-11 w-full">
          {t("Forgot password")}
        </Link>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title={t("Password changed")} subtitle={t("You can now sign in with your new password.")}>
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {t("Your new password is saved.")}
          </div>
          <Link to="/signin" className="btn-primary h-11 w-full">
            {t("Sign in")}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("Choose a new password")} subtitle={t("Use a long password you don't use anywhere else.")} footer={footer}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        <Field label={t("New password")} htmlFor="r-password" error={errors.password} hint={t("At least {n} characters.", { n: MIN_PASSWORD })}>
          <PasswordInput
            id="r-password"
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors.password}
          />
        </Field>
        <Field label={t("Confirm new password")} htmlFor="r-confirm" error={errors.confirm}>
          <PasswordInput
            id="r-confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            invalid={!!errors.confirm}
          />
        </Field>
        <button type="submit" className="btn-primary h-11 w-full" disabled={loading}>
          {loading && <Spinner />}
          {loading ? t("Saving…") : t("Save my new password")}
        </button>
      </form>
    </AuthLayout>
  );
}

export default ResetPassword;
