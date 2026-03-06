/**
 * useTulkki — i18n-hook, lataa tulkki.json-sanakirjan.
 * Sama sanakirja kuin Qt-ohjelmassa (kitsas/tr/tulkki.json).
 */
import { useCallback } from "react";
import tulkkiData from "./tulkki.json";
import { useKieliStore } from "../stores/kieliStore.js";

type TulkkiData = Record<string, Record<string, string>>;
const tulkki = tulkkiData as TulkkiData;

export function useTulkki() {
  const kieli = useKieliStore((s) => s.kieli);

  /** Käännä teksti — palauttaa suomenkielisen jos käännöstä ei löydy */
  const t = useCallback(
    (avain: string): string => {
      const kaannos = tulkki[avain];
      if (!kaannos) return avain;
      return kaannos[kieli] ?? kaannos["fi"] ?? avain;
    },
    [kieli]
  );

  return { t, kieli };
}
