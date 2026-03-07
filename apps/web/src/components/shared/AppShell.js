import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore.js";
const NAVIGAATIO = [
    { polku: "/kirjaus", nimi: "Journal entry", ikoni: "✏️" },
    { polku: "/selaus", nimi: "Browse", ikoni: "🔍" },
    { polku: "/laskutus", nimi: "Invoicing", ikoni: "📄" },
    { polku: "/tuotteet", nimi: "Products", ikoni: "📦" },
    { polku: "/alv", nimi: "VAT", ikoni: "🧾" },
    { polku: "/raportti", nimi: "Reports", ikoni: "📊" },
    { polku: "/arkisto", nimi: "Archive", ikoni: "📁" },
    { polku: "/kierto", nimi: "Workflow", ikoni: "🔄" },
    { polku: "/maaritys", nimi: "Settings", ikoni: "⚙️" },
];
export function AppShell({ children }) {
    const { bookId, kirjauduUlos, isAdmin } = useAuthStore();
    const location = useLocation();
    const nykyinenPolku = location.pathname;
    // Ilman kirjanpitoa — näytä vain sisältö
    if (!bookId || nykyinenPolku === "/kirjaudu" || nykyinenPolku === "/") {
        return _jsx(_Fragment, { children: children });
    }
    return (_jsxs("div", { className: "flex h-screen bg-gray-50", children: [_jsxs("nav", { className: "w-56 bg-white border-r flex flex-col", children: [_jsx("div", { className: "px-4 py-5 border-b", children: _jsx("h1", { className: "text-lg font-bold text-kitsas-700", children: "Kitsas" }) }), _jsx("div", { className: "flex-1 overflow-y-auto py-2", children: NAVIGAATIO.map((kohde) => {
                            const aktiivinen = nykyinenPolku.startsWith(kohde.polku);
                            return (_jsxs(NavLink, { to: kohde.polku, className: `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${aktiivinen
                                    ? "bg-kitsas-50 text-kitsas-700 font-medium border-r-2 border-kitsas-600"
                                    : "text-gray-600 hover:bg-gray-50"}`, children: [_jsx("span", { children: kohde.ikoni }), _jsx("span", { children: kohde.nimi })] }, kohde.polku));
                        }) }), _jsxs("div", { className: "border-t px-4 py-3 space-y-2", children: [isAdmin && _jsxs(NavLink, { to: "/admin", className: ({ isActive }) => `flex items-center gap-3 px-0 py-1.5 text-sm transition-colors ${isActive ? "text-kitsas-700 font-medium" : "text-gray-600 hover:text-gray-900"}`, children: [_jsx("span", { children: "🛡️" }), _jsx("span", { children: "Admin" })] }), _jsx("button", { onClick: kirjauduUlos, className: "text-sm text-gray-500 hover:text-gray-700", children: "Log out" })] })] }), _jsx("main", { className: "flex-1 overflow-y-auto", children: children })] }));
}
