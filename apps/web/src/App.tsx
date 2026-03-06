/**
 * App — React Router DOM -pohjainen pääkomponentti
 *
 * Phase 5+6: /arkisto + /maaritys käytössä
 */
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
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
  if (!token) return <Navigate to="/kirjaudu" replace />;
  return <Outlet />;
}

function KirjanpitoReitti() {
  const { token, bookId } = useAuthStore();
  if (!token) return <Navigate to="/kirjaudu" replace />;
  if (!bookId) return <Navigate to="/" replace />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Julkiset */}
        <Route path="/kirjaudu" element={<KirjautumisLomake />} />

        {/* Kirjautunut mutta ei kirjanpitoa valittu */}
        <Route element={<SuojattuReitti />}>
          <Route path="/" element={<AloitusSivu />} />
        </Route>

        {/* Kirjanpito-scoped sivut */}
        <Route element={<KirjanpitoReitti />}>
          {/* /kirjaus — uusi kirjaus; /kirjaus/:id — avaa olemassa oleva */}
          <Route path="/kirjaus" element={<KirjausSivu />} />
          <Route path="/kirjaus/:id" element={<KirjausSivu />} />
          <Route path="/selaus" element={<SelausSivu />} />
          <Route path="/kierto" element={<KiertoSivu />} />

          {/* Phase 3: Laskutus */}
          <Route path="/laskutus" element={<LaskutusSivu />} />
          <Route path="/laskutus/uusi" element={<LaskuLomake />} />
          <Route path="/laskutus/:id" element={<LaskuLomake />} />

          <Route path="/alv" element={<AlvSivu />} />
          <Route path="/raportti" element={<RaporttiSivu />} />
          <Route path="/arkisto" element={<ArkistoSivu />} />
          <Route path="/maaritys" element={<MaaritySivu />} />
        </Route>

        {/* Tuntematon reitti */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

