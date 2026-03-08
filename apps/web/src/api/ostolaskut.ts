/**
 * TanStack Query -hookit ostolaskutukselle (saapuvat ostolaskut)
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface OstolaskuData {
  id?: number;
  pvm?: string | undefined;
  laskupvm?: string | undefined;
  erapvm?: string | undefined;
  otsikko?: string | undefined;
  kumppani?: number | undefined;
  kumppaniNimi?: string | undefined;
  viite?: string | undefined;
  tila?: number | undefined;
}

export interface OcrEhdotus {
  toimittaja?: string | undefined;
  ytunnus?: string | undefined;
  pvm?: string | undefined;
  erapvm?: string | undefined;
  summa?: number | undefined;
  viite?: string | undefined;
  alvProsentti?: number | undefined;
  tiedostoNimi: string;
  mimetyyppi: string;
}

const avaimet = {
  lista: (bookId: string, params?: Record<string, string>) =>
    ["ostolaskut", bookId, params] as const,
  yksi: (bookId: string, id: number) => ["ostolaskut", bookId, id] as const,
};

export function useOstolaskut(params?: Record<string, string>) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.lista(bookId ?? "", params),
    queryFn: () => {
      const polku = api.kirjanpitoPolku("/ostolaskut");
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<OstolaskuData[]>(polku + qs);
    },
    enabled: !!bookId,
  });
}

export function useOstolasku(id: number | undefined) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.yksi(bookId ?? "", id ?? 0),
    queryFn: () =>
      api.get<OstolaskuData>(api.kirjanpitoPolku(`/ostolaskut/${id}`)),
    enabled: !!bookId && !!id,
  });
}

export function useUusiOstolaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (formData: FormData) =>
      api.uploadFile<{ id: number; liiteId?: number }>(
        api.kirjanpitoPolku("/ostolaskut"),
        formData
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ostolaskut", bookId] });
    },
  });
}

export function usePaivitaOstolaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<OstolaskuData> }) =>
      api.put<{ id: number }>(api.kirjanpitoPolku(`/ostolaskut/${id}`), data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["ostolaskut", bookId] });
      queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
    },
  });
}

export function useMuutaOstolaskunTilaMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, tila }: { id: number; tila: number }) =>
      api.patch<{ id: number }>(api.kirjanpitoPolku(`/ostolaskut/${id}`), { tila }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["ostolaskut", bookId] });
      queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
    },
  });
}

export function usePoistaOstolaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (id: number) =>
      api.delete<void>(api.kirjanpitoPolku(`/ostolaskut/${id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ostolaskut", bookId] });
    },
  });
}

/** OCR-tunnistus: lähettää tiedoston API:lle → palauttaa OcrEhdotus */
export function useOcrMutation() {
  return useMutation({
    mutationFn: (tiedosto: File) => {
      const formData = new FormData();
      formData.append("tiedosto", tiedosto);
      return api.uploadFile<OcrEhdotus>(
        api.kirjanpitoPolku("/tuonti/ocr"),
        formData
      );
    },
  });
}
