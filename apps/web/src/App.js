import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * App — React Router DOM -pohjainen pääkomponentti
 *
 * Phase 5+6: /arkisto + /maaritys käytössä
 */
import { BrowserRouter, Routes, Route, Navigate, Outlet, } from "react-router-dom";
import { useAuthStore } from "./stores/authStore.js";
import { AppShell } from "./components/shared/AppShell.js";
import { KirjautumisLomake } from "./components/shared/KirjautumisLomake.js";
import { AloitusSivu } from "./components/shared/AloitusSivu.js";
import { KirjausSivu } from "./components/kirjaus/KirjausSivu.js";
import { SelausSivu } from "./components/selaus/SelausSivu.js";
import { KiertoSivu } from "./components/kierto/KiertoSivu.js";
import { LaskutusSivu } from "./components/laskutus/LaskutusSivu.js";
import { LaskuLomake } from "./components/laskutus/LaskuLomake.js";
import { RaporttiSivu } from "./components/raportit/RaporttiSivu.js";
import { AlvSivu } from "./components/alv/AlvSivu.js";
import { ArkistoSivu } from "./components/arkisto/ArkistoSivu.js";
import { MaaritySivu } from "./components/maaritys/MaaritySivu.js";
function SuojattuReitti() {
    const token = useAuthStore((s) => s.token);
    if (!token)
        return _jsx(Navigate, { to: "/kirjaudu", replace: true });
    return _jsx(Outlet, {});
}
function KirjanpitoReitti() {
    const { token, bookId } = useAuthStore();
    if (!token)
        return _jsx(Navigate, { to: "/kirjaudu", replace: true });
    if (!bookId)
        return _jsx(Navigate, { to: "/", replace: true });
    return (_jsx(AppShell, { children: _jsx(Outlet, {}) }));
}
export function App() {
    return (_jsx(BrowserRouter, { children: _jsxs(Routes, { children: [_jsx(Route, { path: "/kirjaudu", element: _jsx(KirjautumisLomake, {}) }), _jsx(Route, { element: _jsx(SuojattuReitti, {}), children: _jsx(Route, { path: "/", element: _jsx(AloitusSivu, {}) }) }), _jsxs(Route, { element: _jsx(KirjanpitoReitti, {}), children: [_jsx(Route, { path: "/kirjaus", element: _jsx(KirjausSivu, {}) }), _jsx(Route, { path: "/kirjaus/:id", element: _jsx(KirjausSivu, {}) }), _jsx(Route, { path: "/selaus", element: _jsx(SelausSivu, {}) }), _jsx(Route, { path: "/kierto", element: _jsx(KiertoSivu, {}) }), _jsx(Route, { path: "/laskutus", element: _jsx(LaskutusSivu, {}) }), _jsx(Route, { path: "/laskutus/uusi", element: _jsx(LaskuLomake, {}) }), _jsx(Route, { path: "/laskutus/:id", element: _jsx(LaskuLomake, {}) }), _jsx(Route, { path: "/alv", element: _jsx(AlvSivu, {}) }), _jsx(Route, { path: "/raportti", element: _jsx(RaporttiSivu, {}) }), _jsx(Route, { path: "/arkisto", element: _jsx(ArkistoSivu, {}) }), _jsx(Route, { path: "/maaritys", element: _jsx(MaaritySivu, {}) })] }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] }) }));
}
