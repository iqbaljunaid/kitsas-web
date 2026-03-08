/**
 * App — React Router DOM -pohjainen pääkomponentti
 *
 * Phase 5+6: /arkisto + /maaritys käytössä
 */
import { useEffect } from "react";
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
import { KumppaniSivu } from "./components/kumppanit/KumppaniSivu.js";
import { TuotteetSivu } from "./components/tuotteet/TuotteetSivu.js";
import { AdminSivu } from "./components/admin/AdminSivu.js";
import { AdminShell } from "./components/shared/AdminShell.js";
import { OstolaskutSivu } from "./components/ostolaskut/OstolaskutSivu.js";

function SuojattuReitti() {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/kirjaudu" replace />;
  return <Outlet />;
}

function AdminReitti() {
  const { token, isAdmin } = useAuthStore();
  if (!token) return <Navigate to="/kirjaudu" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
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
  const isRestoring = useAuthStore((s) => s.isRestoring);

  useEffect(() => {
    const { token, bookId, kirjaudu, kirjauduUlos, asetaKirjanpito, asetaRestoring } =
      useAuthStore.getState();

    if (token) {
      asetaRestoring(false);
      return;
    }

    fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" })
      .then(async (res) => {
        if (!res.ok) { kirjauduUlos(); return; }
        const data = await res.json() as { token: string; isAdmin?: boolean };
        const persistedEmail = useAuthStore.getState().email ?? "";
        kirjaudu(data.token, persistedEmail, data.isAdmin ?? false);

        if (bookId) {
          const bookRes = await fetch(`/api/v1/books/${bookId}/access`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({}),
            credentials: "include",
          });
          if (bookRes.ok) {
            const bookData = await bookRes.json() as { token: string };
            asetaKirjanpito(bookId, bookData.token);
          }
        }
      })
      .catch(() => kirjauduUlos())
      .finally(() => asetaRestoring(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (isRestoring) return null;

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

          <Route path="/ostolaskut" element={<OstolaskutSivu />} />
          <Route path="/alv" element={<AlvSivu />} />
          <Route path="/raportti" element={<RaporttiSivu />} />
          <Route path="/arkisto" element={<ArkistoSivu />} />
          <Route path="/maaritys" element={<MaaritySivu />} />
          <Route path="/kumppanit" element={<KumppaniSivu />} />
          <Route path="/tuotteet" element={<TuotteetSivu />} />
        </Route>

        {/* Admin — vaatii isAdmin-lipun, ei kirjanpitoa */}
        <Route element={<AdminReitti />}>
          <Route path="/admin" element={<AdminSivu />} />
        </Route>

        {/* Tuntematon reitti */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

