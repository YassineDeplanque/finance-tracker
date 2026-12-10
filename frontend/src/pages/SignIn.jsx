import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import api, { apiErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";
import { Field, PasswordInput, Spinner } from "../components/ui";
import { t } from "../i18n";

function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!email || !password) {
      setError(t("Please enter your email and password."));
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await api.post("/user/login", { email: email.trim(), password });
      if (!res.data.token) throw new Error("No token received");
      login(res.data.token, res.data.user || { email });
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.status === 401
          ? t("Incorrect email or password.")
          : apiErrorMessage(err)
      );
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t("Welcome back")}
      subtitle={t("Sign in to keep track of your finances.")}
      footer={
        <>
          {t("New to BlueTrack?")}{" "}
          <Link to="/signup" className="font-medium text-brand-600 hover:text-brand-700">
            {t("Create an account")}
          </Link>
        </>
      }
    >
      <form onSubmit={handleLogin} className="space-y-5" noValidate>
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <Field label={t("Email")} htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input"
          />
        </Field>

        <Field label={t("Password")} htmlFor="password">
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("Your password")}
          />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              {t("Forgot password?")}
            </Link>
          </div>
        </Field>

        <button type="submit" className="btn-primary h-11 w-full" disabled={loading}>
          {loading && <Spinner />}
          {loading ? t("Signing in…") : t("Sign in")}
        </button>
      </form>
    </AuthLayout>
  );
}

export default SignIn;
