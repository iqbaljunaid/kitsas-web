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

  kirjaudu: (token: string, email: string) => void;
  kirjauduUlos: () => void;
  asetaKirjanpito: (bookId: string, bookToken: string) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      token: null,
      email: null,
      bookId: null,
      bookToken: null,

      kirjaudu: (token, email) => set({ token, email }),
      kirjauduUlos: () =>
        set({ token: null, email: null, bookId: null, bookToken: null }),
      asetaKirjanpito: (bookId, bookToken) => set({ bookId, bookToken }),
    }),
    {
      name: "kitsas-auth",
      // Älä tallenna token sessionStorage:iin — käytetään vain muistissa
      // bookId tallennetaan pysyvästi kirjanpitovalinnan muistamiseksi
      partialize: (state) => ({ email: state.email, bookId: state.bookId }),
    }
  )
);
