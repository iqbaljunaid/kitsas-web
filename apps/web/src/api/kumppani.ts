/**
 * TanStack Query -hookit kumppaneille (asiakkaat ja toimittajat)
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface KumppaniData {
  id?: number | undefined;
  nimi: string;
  alvtunnus?: string | undefined;
  json?: string | undefined;
  // Unpacked from json for form use:
  osoite?: string | undefined;
  postinumero?: string | undefined;
  kaupunki?: string | undefined;
}

const avaimet = {
  lista: (bookId: string, haku?: string) => ["kumppanit", bookId, haku] as const,
  asiakkaat: (bookId: string, haku?: string) => ["asiakkaat", bookId, haku] as const,
  toimittajat: (bookId: string, haku?: string) => ["toimittajat", bookId, haku] as const,
  yksi: (bookId: string, id: number) => ["kumppanit", bookId, id] as const,
};

export function useKumppanit(haku?: string, options?: { enabled?: boolean }) {
  const bookId = useAuthStore((s) => s.bookId);
  const enabled =
    options?.enabled !== undefined ? options.enabled && !!bookId : !!bookId;
  return useQuery({
    queryKey: avaimet.lista(bookId ?? "", haku),
    queryFn: () => {
      const qs = haku ? `?haku=${encodeURIComponent(haku)}` : "";
      return api.get<KumppaniData[]>(api.kirjanpitoPolku(`/kumppanit${qs}`));
    },
    enabled,
  });
}

export function useAsiakkaat(haku?: string, options?: { enabled?: boolean }) {
  const bookId = useAuthStore((s) => s.bookId);
  const enabled =
    options?.enabled !== undefined ? options.enabled && !!bookId : !!bookId;
  return useQuery({
    queryKey: avaimet.asiakkaat(bookId ?? "", haku),
    queryFn: () => {
      const qs = haku ? `?haku=${encodeURIComponent(haku)}` : "";
      return api.get<KumppaniData[]>(api.kirjanpitoPolku(`/asiakkaat${qs}`));
    },
    enabled,
  });
}

export function useToimittajat(haku?: string, options?: { enabled?: boolean }) {
  const bookId = useAuthStore((s) => s.bookId);
  const enabled =
    options?.enabled !== undefined ? options.enabled && !!bookId : !!bookId;
  return useQuery({
    queryKey: avaimet.toimittajat(bookId ?? "", haku),
    queryFn: () => {
      const qs = haku ? `?haku=${encodeURIComponent(haku)}` : "";
      return api.get<KumppaniData[]>(api.kirjanpitoPolku(`/toimittajat${qs}`));
    },
    enabled,
  });
}

export function useKumppani(id?: number) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: avaimet.yksi(bookId ?? "", id ?? 0),
    queryFn: () =>
      api.get<KumppaniData>(api.kirjanpitoPolku(`/kumppanit/${id}`)),
    enabled: !!bookId && !!id,
  });
}

function muodostaPayload(data: KumppaniData) {
  return {
    nimi: data.nimi,
    alvtunnus: data.alvtunnus || undefined,
    json: JSON.stringify({
      osoite: data.osoite,
      postinumero: data.postinumero,
      kaupunki: data.kaupunki,
    }),
  };
}

export function useUusiKumppaniMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (data: KumppaniData) =>
      api.post<KumppaniData>(api.kirjanpitoPolku("/kumppanit"), muodostaPayload(data)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kumppanit", bookId] });
      queryClient.invalidateQueries({ queryKey: ["asiakkaat", bookId] });
      queryClient.invalidateQueries({ queryKey: ["toimittajat", bookId] });
    },
  });
}

export function usePaivitaKumppaniMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: KumppaniData }) =>
      api.put<{ id: number }>(
        api.kirjanpitoPolku(`/kumppanit/${id}`),
        muodostaPayload(data)
      ),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["kumppanit", bookId] });
      queryClient.invalidateQueries({ queryKey: ["asiakkaat", bookId] });
      queryClient.invalidateQueries({ queryKey: ["toimittajat", bookId] });
      queryClient.invalidateQueries({
        queryKey: avaimet.yksi(bookId ?? "", id),
      });
    },
  });
}

export function usePoistaKumppaniMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (id: number) =>
      api.delete<void>(api.kirjanpitoPolku(`/kumppanit/${id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kumppanit", bookId] });
      queryClient.invalidateQueries({ queryKey: ["asiakkaat", bookId] });
      queryClient.invalidateQueries({ queryKey: ["toimittajat", bookId] });
    },
  });
}
