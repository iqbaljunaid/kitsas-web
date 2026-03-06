/**
 * TanStack Query -hookit raporteille
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface RaporttiRivi {
  label: string;
  saldo: number;
  taso: number;
  tyyli: "bold" | "normal";
  negatiivinen: boolean;
  onValiyhteensa: boolean;
  tilit?: { numero: number; nimi: string; saldo: number }[];
}

export interface RaporttiTulos {
  tyyppi: string;
  nimi: string;
  alkupvm: string;
  loppupvm: string;
  rivit: RaporttiRivi[];
}

export interface RaporttiListaItem {
  tyyppi: string;
  nimi: string;
}

export function useRaporttiLista(kieli = "en") {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["raportit", "lista", bookId, kieli],
    queryFn: () =>
      api.get<RaporttiListaItem[]>(
        api.kirjanpitoPolku(`/raportit?kieli=${kieli}`)
      ),
    enabled: !!bookId,
  });
}

export function useRaportti(
  tyyppi: string | undefined,
  alkupvm: string,
  loppupvm: string,
  kieli = "en"
) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["raportit", bookId, tyyppi, alkupvm, loppupvm, kieli],
    queryFn: () => {
      const qs = new URLSearchParams({
        alkupvm,
        loppupvm,
        kieli,
      }).toString();
      return api.get<RaporttiTulos>(
        api.kirjanpitoPolku(`/raportit/${encodeURIComponent(tyyppi!)}?${qs}`)
      );
    },
    enabled: !!bookId && !!tyyppi && !!alkupvm && !!loppupvm,
  });
}
