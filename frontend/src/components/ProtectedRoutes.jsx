import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Signed-in only pages: otherwise go to sign in, then come back here.
const ProtectedRoutes = () => {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/signin" replace state={{ from: location.pathname }} />;
};

// Sign in / sign up: already signed in users go straight to the app.
export const GuestRoutes = () => {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
};

export default ProtectedRoutes;
