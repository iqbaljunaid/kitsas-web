/**
 * Auth-store — kirjautumistila Zustandilla
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
export const useAuthStore = create()(persist((set) => ({
    token: null,
    email: null,
    bookId: null,
    bookToken: null,
    isRestoring: true,
    isAdmin: false,
    kirjaudu: (token, email, isAdmin) => set({ token, email, isAdmin }),
    kirjauduUlos: () => set({ token: null, email: null, bookId: null, bookToken: null, isAdmin: false }),
    asetaKirjanpito: (bookId, bookToken) => set({ bookId, bookToken }),
    asetaRestoring: (v) => set({ isRestoring: v }),
}), {
    name: "kitsas-auth",
    // Älä tallenna token sessionStorage:iin — käytetään vain muistissa
    // bookId tallennetaan pysyvästi kirjanpitovalinnan muistamiseksi
    partialize: (state) => ({ email: state.email, bookId: state.bookId }),
}));
