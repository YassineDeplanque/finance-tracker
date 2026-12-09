import { Outlet } from "react-router-dom";
import { Sidebar, MobileNav } from "./Navbar";

function Layout() {
  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar />
      <MobileNav />
      <main className="pb-24 md:pb-0 md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export default Layout;
