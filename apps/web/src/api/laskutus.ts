/**
 * TanStack Query -hookit myyntilaskutukselle
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface LaskuRivi {
  rivi?: number;
  selite: string;
  myyntikpl: number;
  ahinta: number;
  alvprosentti: number;
  tuote?: number;
}

export interface LaskuData {
  id?: number;
  pvm?: string;
  laskupvm: string;
  erapvm: string;
  otsikko?: string;
  sarja?: string;
  tunniste?: number;
  viite?: string;
  kumppani?: number;
  kumppaniNimi?: string | undefined;
  tila?: number;
  rivit: LaskuRivi[];
  yhteensa?: { netto: number; alv: number; brutto: number };
}

const avaimet = {
  lista: (bookId: string, params?: Record<string, string>) =>
    ["myyntilasku", bookId, params] as const,
  yksi: (bookId: string, id: number) => ["myyntilasku", bookId, id] as const,
};

export function useMyyntilaskut(params?: Record<string, string>) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.lista(bookId ?? "", params),
    queryFn: () => {
      const polku = api.kirjanpitoPolku("/myyntilasku");
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<LaskuData[]>(polku + qs);
    },
    enabled: !!bookId,
  });
}

export function useMyyntilasku(id: number | undefined) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.yksi(bookId ?? "", id ?? 0),
    queryFn: () =>
      api.get<LaskuData>(api.kirjanpitoPolku(`/myyntilasku/${id}`)),
    enabled: !!bookId && !!id,
  });
}

export function useUusiLaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (lasku: LaskuData) =>
      api.post<{ id: number; tunniste: number; viite: string }>(
        api.kirjanpitoPolku("/myyntilasku"),
        lasku
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
    },
  });
}

export function usePaivitaLaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, lasku }: { id: number; lasku: LaskuData }) =>
      api.put<{ id: number }>(api.kirjanpitoPolku(`/myyntilasku/${id}`), lasku),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
      queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
    },
  });
}

export function useMuutaLaskunTilaMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, tila }: { id: number; tila: number }) =>
      api.patch<{ id: number }>(api.kirjanpitoPolku(`/myyntilasku/${id}`), { tila }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
      queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
    },
  });
}

export function useLahetaLaskuMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, email }: { id: number; email?: string }) =>
      api.post<{ ok: boolean; viesti: string }>(
        api.kirjanpitoPolku(`/myyntilasku/${id}/laheta`),
        { email, tapa: email ? "email" : "finvoice" }
      ),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
      queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
    },
  });
}

/** Palauta FinVoice-XML latausUrl */
export function finvoiceUrl(bookId: string, id: number): string {
  return `/api/v1/books/${bookId}/myyntilasku/${id}/finvoice`;
}

/** Palauta invoice PDF latausUrl */
export function laskuPdfUrl(bookId: string, id: number): string {
  return `/api/v1/books/${bookId}/myyntilasku/${id}/pdf`;
}
