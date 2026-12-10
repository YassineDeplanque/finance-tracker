import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "../components/ui";
import { t } from "../i18n";

function NotFound() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-canvas px-6 py-6">
      <Link to="/" className="self-start" aria-label={t("BlueTrack home")}>
        <Logo />
      </Link>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface text-brand-600 shadow-card">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-6 text-sm font-semibold text-brand-600">{t("Error 404")}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("This page doesn't exist")}</h1>
        <p className="mt-3 max-w-sm text-ink-muted">
          {t("The link may be broken, or the page may have been moved.")}
        </p>
        <Link to={user ? "/dashboard" : "/"} className="btn-primary mt-8 h-11 px-5">
          <ArrowLeft className="h-4 w-4" />
          {user ? t("Back to dashboard") : t("Back to home")}
        </Link>
      </div>
    </div>
  );
}

export default NotFound;
