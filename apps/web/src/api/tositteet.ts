/**
 * TanStack Query -hookit tositteille
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
import type { TositeData } from "@kitsas/domain";

export const tositeAvaimet = {
  kaikki: (bookId: string, params?: Record<string, string>) =>
    ["tositteet", bookId, params] as const,
  yksi: (bookId: string, id: number) => ["tositteet", bookId, id] as const,
};

/** Hae tositteen lista */
export function useTositteet(params?: Record<string, string>) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: tositeAvaimet.kaikki(bookId ?? "", params),
    queryFn: () => {
      const polku = api.kirjanpitoPolku("/tositteet");
      const qs = params ? "?" + new URLSearchParams(params).toString() : "";
      return api.get<TositeData[]>(polku + qs);
    },
    enabled: !!bookId,
  });
}

/** Hae yksittäinen tosite */
export function useTosite(id: number) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: tositeAvaimet.yksi(bookId ?? "", id),
    queryFn: () =>
      api.get<TositeData>(api.kirjanpitoPolku(`/tositteet/${id}`)),
    enabled: !!bookId && id > 0,
  });
}

/** Tallenna tosite */
export function useTallennaTositeMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: async (tosite: TositeData) => {
      const polku = api.kirjanpitoPolku("/tositteet");
      if (tosite.id) {
        return api.put<{ id: number }>(`${polku}/${tosite.id}`, tosite);
      }
      return api.post<{ id: number }>(polku, tosite);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tositteet", bookId],
      });
    },
  });
}

/** Muuta tositteen tila */
export function useMuutaTilaMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, tila }: { id: number; tila: number }) =>
      api.patch<{ id: number }>(
        api.kirjanpitoPolku(`/tositteet/${id}`),
        { tila }
      ),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["tositteet", bookId] });
      queryClient.invalidateQueries({
        queryKey: tositeAvaimet.yksi(bookId ?? "", id),
      });
    },
  });
}
