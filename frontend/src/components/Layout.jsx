import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar, MobileNav } from "./Navbar";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { TransactionModalProvider } from "../context/TransactionModalContext";

function Layout() {
  const { updateUser } = useAuth();

  // Refresh the stored profile (name, email) once per visit.
  useEffect(() => {
    api
      .get("/user/me")
      .then((res) => res.data.user && updateUser(res.data.user))
      .catch(() => {});
  }, [updateUser]);

  return (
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
  );
}

export default Layout;
