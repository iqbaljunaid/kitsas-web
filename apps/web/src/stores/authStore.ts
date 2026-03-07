/**
 * Auth-store — kirjautumistila Zustandilla
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthStore {
  /** Access token (15 min) */
  token: string | null;
  /** Kirjautunut käyttäjä */
  email: string | null;
  /** Valitun kirjanpidon ID */
  bookId: string | null;
  /** Kirjanpito-scoped token (sisältää oikeudet) */
  bookToken: string | null;
  /** true kun istuntoa palautetaan refresh-cookiella sivun latauksen jälkeen */
  isRestoring: boolean;
  /** Onko käyttäjä järjestelmäadministraattori */
  isAdmin: boolean;

  kirjaudu: (token: string, email: string, isAdmin: boolean) => void;
  kirjauduUlos: () => void;
  asetaKirjanpito: (bookId: string, bookToken: string) => void;
  asetaRestoring: (v: boolean) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      token: null,
      email: null,
      bookId: null,
      bookToken: null,
      isRestoring: true,
      isAdmin: false,

      kirjaudu: (token, email, isAdmin) => set({ token, email, isAdmin }),
      kirjauduUlos: () =>
        set({ token: null, email: null, bookId: null, bookToken: null, isAdmin: false }),
      asetaKirjanpito: (bookId, bookToken) => set({ bookId, bookToken }),
      asetaRestoring: (v) => set({ isRestoring: v }),
    }),
    {
      name: "kitsas-auth",
      // Älä tallenna token sessionStorage:iin — käytetään vain muistissa
      // bookId tallennetaan pysyvästi kirjanpitovalinnan muistamiseksi
      partialize: (state) => ({ email: state.email, bookId: state.bookId }),
    }
  )
);
