/**
 * Perustietohookit — tilit, tilikaudet, asetukset, kohdennus
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

interface InitData {
  tilit: Array<{
    numero: number;
    tyyppi: string;
    iban: string | null;
    json: string | null;
  }>;
  otsikot: Array<{ numero: number; taso: number; json: string | null }>;
  tilikaudet: Array<{ alkaa: string; loppuu: string; json: string | null }>;
  asetukset: Record<string, string | null>;
  kohdennukset: Array<{ id: number; tyyppi: number; json: string | null }>;
}

export function useInit() {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["init", bookId],
    queryFn: () => api.get<InitData>(api.kirjanpitoPolku("/init")),
    enabled: !!bookId,
    staleTime: 5 * 60_000, // 5 minuuttia — perustiedot muuttuvat harvoin
  });
}

export function useTilit() {
  const { data } = useInit();
  return data?.tilit ?? [];
}

export function useTilikaudet() {
  const { data } = useInit();
  return data?.tilikaudet ?? [];
}

export function useKohdennukset() {
  const { data } = useInit();
  return data?.kohdennukset ?? [];
}

export function useAsetus(avain: string): string | null {
  const { data } = useInit();
  return data?.asetukset[avain] ?? null;
}
