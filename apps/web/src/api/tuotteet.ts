/**
 * TanStack Query -hookit tuotteille ja palveluille
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface TuoteJson {
  hinta?: number;
  alvprosentti?: number;
  yksikko?: string;
}

export interface TuoteRivi {
  id: number;
  nimike: string | null;
  json: string | null;
}

export function parseTuoteJson(t: TuoteRivi): TuoteJson {
  try {
    return t.json ? (JSON.parse(t.json) as TuoteJson) : {};
  } catch {
    return {};
  }
}

const avaimet = {
  lista: (bookId: string) => ["tuotteet", bookId] as const,
};

export function useTuotteet() {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.lista(bookId ?? ""),
    queryFn: () => api.get<TuoteRivi[]>(api.kirjanpitoPolku("/tuotteet")),
    enabled: !!bookId,
  });
}

export function useUusiTuoteMutation() {
  const qc = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);
  return useMutation({
    mutationFn: (body: { nimike: string; json?: string }) =>
      api.post<TuoteRivi>(api.kirjanpitoPolku("/tuotteet"), body),
    onSuccess: () => qc.invalidateQueries({ queryKey: avaimet.lista(bookId ?? "") }),
  });
}

export function usePaivitaTuoteMutation() {
  const qc = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; nimike?: string; json?: string }) =>
      api.put<{ id: number }>(api.kirjanpitoPolku(`/tuotteet/${id}`), body),
    onSuccess: () => qc.invalidateQueries({ queryKey: avaimet.lista(bookId ?? "") }),
  });
}

export function usePoistaTuoteMutation() {
  const qc = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);
  return useMutation({
    mutationFn: (id: number) =>
      api.delete<void>(api.kirjanpitoPolku(`/tuotteet/${id}`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: avaimet.lista(bookId ?? "") }),
  });
}
