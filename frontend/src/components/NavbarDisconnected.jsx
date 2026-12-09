import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./ui";

function NavbarDisconnected() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="BlueTrack home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <Link to="/dashboard" className="btn-primary">
              Open app
            </Link>
          ) : (
            <>
              <Link to="/signin" className="btn-ghost">
                Sign in
              </Link>
              <Link to="/signup" className="btn-primary">
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default NavbarDisconnected;
