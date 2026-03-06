/**
 * kirjausStore — kirjauseditorin tila (Zustand)
 * Vastaa Qt-ohjelman KirjausWg + TositeViennit-tilaa.
 */
import { create } from "zustand";
import { Euro, TositeTila, type TositeData, type VientiData } from "@kitsas/domain";

interface KirjausStore {
  /** Aktiivisena muokattava tosite */
  tosite: TositeData | null;
  /** Onko muutoksia tallentamatta */
  muutettu: boolean;
  /** Virhebittimaski */
  virheet: number;
  /** Debet-summa sentteinä */
  debetYht: bigint;
  /** Kredit-summa sentteinä */
  kreditYht: bigint;

  /** Lataa tosite muokkaukseen */
  lataaTosite: (tosite: TositeData) => void;
  /** Tyhjennä (uusi tosite) */
  nollaa: (pvm?: string, tyyppi?: number) => void;
  /** Päivitä otsikkokenttä */
  paivitaKentta: <K extends keyof TositeData>(kentta: K, arvo: TositeData[K]) => void;
  /** Lisää uusi vienti */
  lisaaVienti: (vienti: VientiData) => void;
  /** Päivitä vienti indeksillä */
  paivitaVienti: (indeksi: number, vienti: Partial<VientiData>) => void;
  /** Poista vienti */
  poistaVienti: (indeksi: number) => void;
  /** Laske yhteissummat */
  laskeYhteissummat: () => void;
}

export const useKirjausStore = create<KirjausStore>((set, get) => ({
  tosite: null,
  muutettu: false,
  virheet: 0,
  debetYht: 0n,
  kreditYht: 0n,

  lataaTosite: (tosite) =>
    set({ tosite, muutettu: false, virheet: 0 }),

  nollaa: (pvm, tyyppi = 1) =>
    set({
      tosite: {
        pvm: pvm ?? new Date().toISOString().slice(0, 10),
        tyyppi,
        tila: TositeTila.LUONNOS,
        viennit: [],
      },
      muutettu: false,
      virheet: 0,
      debetYht: 0n,
      kreditYht: 0n,
    }),

  paivitaKentta: (kentta, arvo) =>
    set((state) => ({
      tosite: state.tosite ? { ...state.tosite, [kentta]: arvo } : null,
      muutettu: true,
    })),

  lisaaVienti: (vienti) =>
    set((state) => {
      const viennit = [...(state.tosite?.viennit ?? []), vienti];
      const tosite = state.tosite ? { ...state.tosite, viennit } : null;
      return { tosite, muutettu: true };
    }),

  paivitaVienti: (indeksi, osittainen) =>
    set((state) => {
      const viennit = [...(state.tosite?.viennit ?? [])];
      const vanha = viennit[indeksi];
      if (!vanha) return {};
      viennit[indeksi] = { ...vanha, ...osittainen };
      const tosite = state.tosite ? { ...state.tosite, viennit } : null;
      const store = { tosite, muutettu: true };
      return store;
    }),

  poistaVienti: (indeksi) =>
    set((state) => {
      const viennit = (state.tosite?.viennit ?? []).filter((_: VientiData, i: number) => i !== indeksi);
      const tosite = state.tosite ? { ...state.tosite, viennit } : null;
      return { tosite, muutettu: true };
    }),

  laskeYhteissummat: () => {
    const { tosite } = get();
    const viennit = tosite?.viennit ?? [];
    let debetYht = 0n;
    let kreditYht = 0n;
    for (const v of viennit) {
      if (v.debet) debetYht += v.debet;
      if (v.kredit) kreditYht += v.kredit;
    }
    set({ debetYht, kreditYht });
  },
}));

/** Onko kirjaus tasapainossa */
export function onkoTasapainossa(store: KirjausStore): boolean {
  return store.debetYht === store.kreditYht;
}
