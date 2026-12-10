import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./ui";
import LanguageSwitch from "./LanguageSwitch";
import ThemeSwitch from "./ThemeSwitch";
import { t } from "../i18n";

function NavbarDisconnected() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-surface/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label={t("BlueTrack home")}>
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          <ThemeSwitch />
          <LanguageSwitch />
          {user ? (
            <Link to="/dashboard" className="btn-primary">
              {t("Open app")}
            </Link>
          ) : (
            <>
              <Link to="/signin" className="btn-ghost">
                {t("Sign in")}
              </Link>
              <Link to="/signup" className="btn-primary">
                {t("Get started")}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default NavbarDisconnected;
