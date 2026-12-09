import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Signed-in only pages: otherwise go to sign in, then come back here.
const ProtectedRoutes = () => {
  const { user, signedOut } = useAuth();
  const location = useLocation();
  if (user) return <Outlet />;
  // Signed out on purpose: back to the home page. Otherwise (expired session,
  // direct link): sign in, then come back here.
  return signedOut ? (
    <Navigate to="/" replace />
  ) : (
    <Navigate to="/signin" replace state={{ from: location.pathname }} />
  );
};

// Sign in / sign up: already signed in users go straight to the app.
export const GuestRoutes = () => {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
};

export default ProtectedRoutes;
