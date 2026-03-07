/**
 * Maaritys-API-hookit — asetukset, tilikartta, tilikaudet, tilinpäätös
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

// --- Asetukset ---

export function useAsetukset() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  return useQuery<Record<string, string | null>>({
    queryKey: ["asetukset", bookId],
    queryFn: () => api.get(api.kirjanpitoPolku("/asetukset")),
    enabled: !!bookId,
  });
}

export function useTallennaAsetusMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ avain, arvo }: { avain: string; arvo: string }) =>
      api.put(api.kirjanpitoPolku(`/asetukset/${avain}`), { arvo }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["asetukset", bookId] });
    },
  });
}

// --- Tilit ---

export interface TiliInfo {
  numero: number;
  tyyppi: string;
  iban?: string | null;
  json?: string | null;
}

export interface OtsikkoInfo {
  numero: number;
  taso: number;
  json?: string | null;
}

export function useTilikartta() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  return useQuery<{ tilit: TiliInfo[]; otsikot: OtsikkoInfo[] }>({
    queryKey: ["tilit", bookId],
    queryFn: () => api.get(api.kirjanpitoPolku("/tilit")),
    enabled: !!bookId,
  });
}

export interface TiliMuokkausData {
  tyyppi?: string | undefined;
  iban?: string | undefined;
  nimi?:
    | {
        fi?: string | undefined;
        sv?: string | undefined;
        en?: string | undefined;
      }
    | undefined;
}

export function useUusiTiliMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      data: { numero: number; tyyppi: string } & TiliMuokkausData
    ) => api.post<{ numero: number }>(api.kirjanpitoPolku("/tilit"), data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilit", bookId] });
    },
  });
}

export function usePaivitaTiliMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      numero,
      data,
    }: {
      numero: number;
      data: TiliMuokkausData;
    }) => api.put<{ numero: number }>(api.kirjanpitoPolku(`/tilit/${numero}`), data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilit", bookId] });
    },
  });
}

export function usePoistaTiliMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (numero: number) =>
      api.delete<void>(api.kirjanpitoPolku(`/tilit/${numero}`)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilit", bookId] });
    },
  });
}

// --- Tilikaudet ---

export interface TilikausiData {
  alkaa: string;
  loppuu: string;
  json?: string | null;
}

export function useTilikausiLista() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  return useQuery<TilikausiData[]>({
    queryKey: ["tilikaudet", bookId],
    queryFn: () => api.get(api.kirjanpitoPolku("/tilikaudet")),
    enabled: !!bookId,
  });
}

export function useLisaaTilikausiMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { alkaa: string; loppuu: string }) =>
      api.post(api.kirjanpitoPolku("/tilikaudet"), data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilikaudet", bookId] });
    },
  });
}

// --- Tilinpäätös ---

export interface TilinpaatosInfo {
  alkaa: string;
  loppuu: string;
  lukittu: boolean;
  paatospvm: string | null;
}

export function useTilinpaatokset() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  return useQuery<TilinpaatosInfo[]>({
    queryKey: ["tilinpaatos", bookId],
    queryFn: () => api.get(api.kirjanpitoPolku("/tilinpaatos")),
    enabled: !!bookId,
  });
}

export function useLukitseTilikausiMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tilikausi: string) =>
      api.post(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/lukitse`), {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
    },
  });
}

export function useAvaaTilikausiMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tilikausi: string) =>
      api.post(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/avaa`), {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
    },
  });
}

// --- Tilinpäätös-laskelma ja tilien sulkeminen ---

export interface TilinpaatosLaskelmaRivi {
  tili: number;
  nimi: string;
  saldo: number; // senttiä, aina positiivinen
}

export interface TilinpaatosLaskelma {
  alkupvm: string;
  loppupvm: string;
  tuotot: TilinpaatosLaskelmaRivi[];
  kulut: TilinpaatosLaskelmaRivi[];
  tuototYht: number;
  kulutYht: number;
  tulos: number; // positiivinen = voitto, negatiivinen = tappio
  voiSulkea: boolean;
}

export function useTilinpaatosLaskelma(tilikausi: string) {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  return useQuery<TilinpaatosLaskelma>({
    queryKey: ["tilinpaatos-laskelma", bookId, tilikausi],
    queryFn: () =>
      api.get(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/laskelma`)),
    enabled: !!bookId && !!tilikausi,
  });
}

export function useSuljeTilitMutation() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tilikausi: string) =>
      api.post(
        api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/suljeTilit`),
        {}
      ),
    onSuccess: (_, tilikausi) => {
      void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
      void qc.invalidateQueries({
        queryKey: ["tilinpaatos-laskelma", bookId, tilikausi],
      });
      void qc.invalidateQueries({ queryKey: ["tositteet", bookId] });
    },
  });
}
