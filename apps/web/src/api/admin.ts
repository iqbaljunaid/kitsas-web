/**
 * TanStack Query -hookit admin-käyttäjähallinnalle
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";

export interface KayttajaRivi {
  id: number;
  email: string;
  nimi: string | null;
  on_admin: boolean;
}

const avaimet = {
  kayttajat: ["admin", "kayttajat"] as const,
};

export function useKayttajat() {
  return useQuery({
    queryKey: avaimet.kayttajat,
    queryFn: () => api.get<KayttajaRivi[]>("/admin/users"),
  });
}

export function useUusiKayttajaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { email: string; nimi?: string; salasana: string; on_admin?: boolean }) =>
      api.post<{ id: number }>("/admin/users", data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: avaimet.kayttajat });
    },
  });
}

export function usePaivitaKayttajaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: { email?: string; nimi?: string; salasana?: string; on_admin?: boolean };
    }) => api.put<void>(`/admin/users/${id}`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: avaimet.kayttajat });
    },
  });
}

export function usePoistaKayttajaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/users/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: avaimet.kayttajat });
    },
  });
}
