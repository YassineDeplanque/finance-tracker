import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AuthLayout from "../components/AuthLayout";
import RecoveryKeyCard from "../components/RecoveryKeyCard";
import { Field, PasswordInput, Spinner } from "../components/ui";
import { t } from "../i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function validate({ name, lastname, email, password }) {
  const errors = {};
  if (!name.trim()) errors.name = t("Enter your first name.");
  if (!lastname.trim()) errors.lastname = t("Enter your last name.");
  if (!EMAIL_RE.test(email.trim())) errors.email = t("Enter a valid email address.");
  if (password.length < MIN_PASSWORD) errors.password = t("Use at least {n} characters.", { n: MIN_PASSWORD });
  return errors;
}

function SignUp() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({ name: "", lastname: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  // After sign up: the recovery key to show, and the session to open after
  const [done, setDone] = useState(null);

  const update = (key) => (e) => {
    const next = { ...form, [key]: e.target.value };
    setForm(next);
    if (submitted) setErrors(validate(next));
  };

  const enter = ({ token, user }) => {
    login(token, user);
    toast.success(t("Welcome to BlueTrack, {name}!", { name: user.name || form.name.trim() }));
    navigate("/dashboard", { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setServerError("");
    const payload = {
      name: form.name.trim(),
      lastname: form.lastname.trim(),
      email: form.email.trim(),
      password: form.password,
    };

    try {
      const created = await api.post("/user", payload);
      // Sign the new user in right away instead of sending them to the sign-in page.
      const res = await api.post("/user/login", { email: payload.email, password: payload.password });
      const session = { token: res.data.token, user: res.data.user || { email: payload.email } };
      if (created.data.recoveryKey) {
        // Show the recovery key first: opening the session leaves this page
        setDone({ ...session, recoveryKey: created.data.recoveryKey });
      } else {
        enter(session);
      }
    } catch (err) {
      if (err.response?.status === 409) {
        setErrors({ email: t("An account already exists with this email.") });
      } else {
        setServerError(apiErrorMessage(err));
      }
      setLoading(false);
    }
  };

  if (done) {
    return (
      <AuthLayout title={t("Save your recovery key")} subtitle={t("One last step before you start.")}>
        <RecoveryKeyCard
          recoveryKey={done.recoveryKey}
          email={done.user.email}
          onContinue={() => enter(done)}
          continueLabel={t("Go to my dashboard")}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t("Create your account")}
      subtitle={t("Start tracking your income and expenses in under a minute.")}
      footer={
        <>
          {t("Already have an account?")}{" "}
          <Link to="/signin" className="font-medium text-brand-600 hover:text-brand-700">
            {t("Sign in")}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {serverError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {serverError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t("First name")} htmlFor="name" error={errors.name}>
            <input
              id="name"
              autoComplete="given-name"
              autoFocus
              value={form.name}
              onChange={update("name")}
              className={`input ${errors.name ? "input-error" : ""}`}
            />
          </Field>
          <Field label={t("Last name")} htmlFor="lastname" error={errors.lastname}>
            <input
              id="lastname"
              autoComplete="family-name"
              value={form.lastname}
              onChange={update("lastname")}
              className={`input ${errors.lastname ? "input-error" : ""}`}
            />
          </Field>
        </div>

        <Field label={t("Email")} htmlFor="email" error={errors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={update("email")}
            placeholder="you@example.com"
            className={`input ${errors.email ? "input-error" : ""}`}
          />
        </Field>

        <Field
          label={t("Password")}
          htmlFor="password"
          error={errors.password}
          hint={t("At least {n} characters.", { n: MIN_PASSWORD })}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
            invalid={!!errors.password}
          />
        </Field>

        <button type="submit" className="btn-primary h-11 w-full" disabled={loading}>
          {loading && <Spinner />}
          {loading ? t("Creating your account…") : t("Create account")}
        </button>
      </form>
    </AuthLayout>
  );
}

export default SignUp;
