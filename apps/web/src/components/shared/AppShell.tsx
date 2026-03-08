/**
 * AppShell — sivupalkki + pääsisältöalue
 */
import { type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore.js";
import { useTulkki } from "../../i18n/useTulkki.js";

const NAVIGAATIO = [
  { polku: "/kirjaus",   nimiAvain: "Kirjaus",   ikoni: "✏️" },
  { polku: "/selaus",    nimiAvain: "Selaus",    ikoni: "🔍" },
  { polku: "/laskutus",   nimiAvain: "Laskutus",   ikoni: "📄" },
  { polku: "/ostolaskut", nimiAvain: "Ostolaskut", ikoni: "📥" },
  { polku: "/kumppanit",  nimiAvain: "Kumppanit",  ikoni: "🤝" },
  { polku: "/tuotteet",  nimiAvain: "Tuotteet",  ikoni: "📦" },
  { polku: "/alv",       nimiAvain: "Alv",       ikoni: "🧾" },
  { polku: "/raportti",  nimiAvain: "Raportit",  ikoni: "📊" },
  { polku: "/arkisto",   nimiAvain: "Arkisto",   ikoni: "📁" },
  { polku: "/kierto",    nimiAvain: "Kierto",    ikoni: "🔄" },
  { polku: "/maaritys",  nimiAvain: "Asetukset", ikoni: "⚙️" },
];

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { bookId, kirjauduUlos, isAdmin } = useAuthStore();
  const location = useLocation();
  const nykyinenPolku = location.pathname;
  const { t } = useTulkki();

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
                <span>{t(kohde.nimiAvain)}</span>
              </NavLink>
            );
          })}
        </div>

        <div className="border-t px-4 py-3 space-y-2">
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-0 py-1.5 text-sm transition-colors ${
                  isActive
                    ? "text-kitsas-700 font-medium"
                    : "text-gray-600 hover:text-gray-900"
                }`
              }
            >
              <span>🛡️</span>
              <span>{t("Admin")}</span>
            </NavLink>
          )}
          <button
            onClick={kirjauduUlos}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            {t("Kirjaudu ulos")}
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
