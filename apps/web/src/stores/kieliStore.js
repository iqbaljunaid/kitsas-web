import { create } from "zustand";
import { persist } from "zustand/middleware";
export const useKieliStore = create()(persist((set) => ({
    kieli: "en",
    asetaKieli: (kieli) => set({ kieli }),
}), { name: "kitsas-kieli" }));
