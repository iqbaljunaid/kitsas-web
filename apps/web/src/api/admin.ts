/**
 * TanStack Query -hookit admin-käyttäjähallinnalle ja kirjanpitohallinnalle
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";

export interface KayttajaRivi {
  id: number;
  email: string;
  nimi: string | null;
  on_admin: boolean;
}

export interface KirjanpitoRivi {
  id: string;
  nimi: string;
  tyyppi: string;
}

export interface KirjanpitoKayttaja {
  id: number;
  email: string;
  nimi: string | null;
  oikeudet: string;
}

const avaimet = {
  kayttajat: ["admin", "kayttajat"] as const,
  kirjanpidot: ["admin", "kirjanpidot"] as const,
  kirjanpitoKayttajat: (bookId: string) => ["admin", "kirjanpito", bookId, "users"] as const,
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

// ── Kirjanpito-hookit ──────────────────────────────────────────────────────

export function useKirjanpidot() {
  return useQuery({
    queryKey: avaimet.kirjanpidot,
    queryFn: () => api.get<KirjanpitoRivi[]>("/books"),
  });
}

export function useUusiKirjanpitoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { nimi: string; tyyppi: string; alkaa: string; loppuu: string }) =>
      api.post<{ id: string }>("/admin/books", data),
    onSuccess: () => void qc.invalidateQueries({ queryKey: avaimet.kirjanpidot }),
  });
}

export function usePaivitaKirjanpitoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, nimi }: { id: string; nimi: string }) =>
      api.put<void>(`/admin/books/${id}`, { nimi }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: avaimet.kirjanpidot }),
  });
}

export function usePoistaKirjanpitoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/admin/books/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: avaimet.kirjanpidot }),
  });
}

// ── Kirjanpidon käyttöoikeudet ─────────────────────────────────────────────

export function useKirjanpitoKayttajat(bookId: string | null) {
  return useQuery({
    queryKey: avaimet.kirjanpitoKayttajat(bookId ?? ""),
    queryFn: () => api.get<KirjanpitoKayttaja[]>(`/admin/books/${bookId}/users`),
    enabled: !!bookId,
  });
}

export function useLisaaKayttajaOikeusMutation(bookId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { kayttajaId: number; oikeudet: string }) =>
      api.post<void>(`/admin/books/${bookId}/users`, data),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: avaimet.kirjanpitoKayttajat(bookId) }),
  });
}

export function usePoistaKayttajaOikeusMutation(bookId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) =>
      api.delete<void>(`/admin/books/${bookId}/users/${userId}`),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: avaimet.kirjanpitoKayttajat(bookId) }),
  });
}

export function useImportKirjanpitoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, tyyppi }: { file: File; tyyppi: string }) => {
      const formData = new FormData();
      formData.append("file", file);
      return api.uploadFile<{ id: string; nimi: string; tilasto: Record<string, number> }>(
        `/admin/books/import?tyyppi=${encodeURIComponent(tyyppi)}`,
        formData
      );
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: avaimet.kirjanpidot }),
  });
}
