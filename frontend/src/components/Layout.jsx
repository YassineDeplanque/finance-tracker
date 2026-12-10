import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar, MobileNav } from "./Navbar";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { TransactionModalProvider } from "../context/TransactionModalContext";
import { InsightsProvider } from "../context/InsightsContext";
import { runRecurring } from "../lib/recurring";
import { t } from "../i18n";

function Layout() {
  const { updateUser } = useAuth();
  const toast = useToast();

  // Refresh the stored profile (name, email) once per visit.
  useEffect(() => {
    api
      .get("/user/me")
      .then((res) => res.data.user && updateUser(res.data.user))
      .catch(() => {});
  }, [updateUser]);

  // Add the recurring payments (rent, subscriptions…) that fell due since the last visit.
  useEffect(() => {
    runRecurring()
      .then((n) => n > 0 && toast.success(t(n === 1 ? "1 recurring payment added to your transactions" : "{n} recurring payments added to your transactions", { n })))
      .catch(() => {});
  }, [toast]);

  return (
    <InsightsProvider>
    <TransactionModalProvider>
      <div className="min-h-screen bg-canvas">
        <Sidebar />
        <MobileNav />
        <main className="pb-24 md:pb-0 md:pl-64">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-10">
            <Outlet />
          </div>
        </main>
      </div>
    </TransactionModalProvider>
    </InsightsProvider>
  );
}

export default Layout;
