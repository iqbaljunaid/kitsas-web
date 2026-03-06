import { create } from "zustand";
import { persist } from "zustand/middleware";

interface KieliStore {
  kieli: string;
  asetaKieli: (kieli: string) => void;
}

export const useKieliStore = create<KieliStore>()(
  persist(
    (set) => ({
      kieli: "en",
      asetaKieli: (kieli) => set({ kieli }),
    }),
    { name: "kitsas-kieli" }
  )
);
