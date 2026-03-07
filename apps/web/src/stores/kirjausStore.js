/**
 * kirjausStore — kirjauseditorin tila (Zustand)
 * Vastaa Qt-ohjelman KirjausWg + TositeViennit-tilaa.
 */
import { create } from "zustand";
import { TositeTila } from "@kitsas/domain";
export const useKirjausStore = create((set, get) => ({
    tosite: null,
    muutettu: false,
    virheet: 0,
    debetYht: 0n,
    kreditYht: 0n,
    lataaTosite: (tosite) => set({ tosite, muutettu: false, virheet: 0 }),
    nollaa: (pvm, tyyppi = 1) => set({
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
    paivitaKentta: (kentta, arvo) => set((state) => ({
        tosite: state.tosite ? { ...state.tosite, [kentta]: arvo } : null,
        muutettu: true,
    })),
    lisaaVienti: (vienti) => set((state) => {
        const viennit = [...(state.tosite?.viennit ?? []), vienti];
        const tosite = state.tosite ? { ...state.tosite, viennit } : null;
        return { tosite, muutettu: true };
    }),
    paivitaVienti: (indeksi, osittainen) => set((state) => {
        const viennit = [...(state.tosite?.viennit ?? [])];
        const vanha = viennit[indeksi];
        if (!vanha)
            return {};
        viennit[indeksi] = { ...vanha, ...osittainen };
        const tosite = state.tosite ? { ...state.tosite, viennit } : null;
        const store = { tosite, muutettu: true };
        return store;
    }),
    poistaVienti: (indeksi) => set((state) => {
        const viennit = (state.tosite?.viennit ?? []).filter((_, i) => i !== indeksi);
        const tosite = state.tosite ? { ...state.tosite, viennit } : null;
        return { tosite, muutettu: true };
    }),
    laskeYhteissummat: () => {
        const { tosite } = get();
        const viennit = tosite?.viennit ?? [];
        let debetYht = 0n;
        let kreditYht = 0n;
        for (const v of viennit) {
            if (v.debet)
                debetYht += v.debet;
            if (v.kredit)
                kreditYht += v.kredit;
        }
        set({ debetYht, kreditYht });
    },
}));
/** Onko kirjaus tasapainossa */
export function onkoTasapainossa(store) {
    return store.debetYht === store.kreditYht;
}
