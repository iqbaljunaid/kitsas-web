/**
 * AdminShell — hallintanäkymän sivupalkki + pääsisältöalue
 */
import { type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore.js";

interface AdminShellProps {
  children: ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const { kirjauduUlos } = useAuthStore();

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sivupalkki */}
      <nav className="w-56 bg-white border-r flex flex-col">
        <div className="px-4 py-5 border-b">
          <h1 className="text-lg font-bold text-kitsas-700">Kitsas</h1>
          <p className="text-xs text-gray-500 mt-0.5">Admin</p>
        </div>

        <div className="flex-1 py-2">
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                isActive
                  ? "bg-kitsas-50 text-kitsas-700 font-medium border-r-2 border-kitsas-600"
                  : "text-gray-600 hover:bg-gray-50"
              }`
            }
          >
            <span>🛡️</span>
            <span>Admin</span>
          </NavLink>
        </div>

        <div className="border-t px-4 py-3 space-y-2">
          <NavLink
            to="/"
            className="flex items-center gap-3 px-0 py-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors"
          >
            <span>🏠</span>
            <span>Home</span>
          </NavLink>
          <button
            onClick={kirjauduUlos}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Log out
          </button>
        </div>
      </nav>

      {/* Pääsisältö */}
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
