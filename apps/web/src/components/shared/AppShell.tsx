/**
 * AppShell — sivupalkki + pääsisältöalue
 */
import { type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore.js";

const NAVIGAATIO = [
  { polku: "/kirjaus", nimi: "Journal entry", ikoni: "✏️" },
  { polku: "/selaus", nimi: "Browse", ikoni: "🔍" },
  { polku: "/laskutus", nimi: "Invoicing", ikoni: "📄" },
  { polku: "/alv", nimi: "VAT", ikoni: "🧾" },
  { polku: "/raportti", nimi: "Reports", ikoni: "📊" },
  { polku: "/arkisto", nimi: "Archive", ikoni: "📁" },
  { polku: "/kierto", nimi: "Workflow", ikoni: "🔄" },
  { polku: "/maaritys", nimi: "Settings", ikoni: "⚙️" },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { bookId, kirjauduUlos } = useAuthStore();
  const location = useLocation();
  const nykyinenPolku = location.pathname;

  // Ilman kirjanpitoa — näytä vain sisältö
  if (!bookId || nykyinenPolku === "/kirjaudu" || nykyinenPolku === "/") {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sivupalkki */}
      <nav className="w-56 bg-white border-r flex flex-col">
        <div className="px-4 py-5 border-b">
          <h1 className="text-lg font-bold text-kitsas-700">Kitsas</h1>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          {NAVIGAATIO.map((kohde) => {
            const aktiivinen = nykyinenPolku.startsWith(kohde.polku);
            return (
              <NavLink
                key={kohde.polku}
                to={kohde.polku}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  aktiivinen
                    ? "bg-kitsas-50 text-kitsas-700 font-medium border-r-2 border-kitsas-600"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span>{kohde.ikoni}</span>
                <span>{kohde.nimi}</span>
              </NavLink>
            );
          })}
        </div>

        <div className="border-t px-4 py-3">
          <button
            onClick={kirjauduUlos}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Log out
          </button>
        </div>
      </nav>

      {/* Pääsisältö */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
