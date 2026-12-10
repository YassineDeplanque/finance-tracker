import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import Transactions from './pages/Transactions';
import Dashboard from './pages/Dashboard';
import HomeDisconnected from './pages/HomeDisconnected';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import Contact from './pages/Contact';
import Budgets from './pages/Budgets';
import Recurring from './pages/Recurring';
import Import from './pages/Import';
import Goals from './pages/Goals';
import Recap from './pages/Recap';
import Settings from './pages/Settings';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import NotFound from './pages/NotFound';
import ProtectedRoutes, { GuestRoutes } from './components/ProtectedRoutes';
import { useLang } from './i18n';

function App() {
  // Changing the language redraws every page in the new one
  const lang = useLang();

  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter key={lang}>
          <Routes>
            <Route element={<ProtectedRoutes />}>
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/budgets" element={<Budgets />} />
                <Route path="/recurring" element={<Recurring />} />
                <Route path="/import" element={<Import />} />
                <Route path="/goals" element={<Goals />} />
                <Route path="/recap" element={<Recap />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
              {/* Old welcome page: the dashboard is now the home of the app */}
              <Route path="/homeco" element={<Navigate to="/dashboard" replace />} />
            </Route>
            <Route element={<GuestRoutes />}>
              <Route path="/signin" element={<SignIn />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
            </Route>
            {/* Open signed in or not: the link comes from an email */}
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/" element={<HomeDisconnected />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
