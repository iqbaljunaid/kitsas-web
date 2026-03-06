/**
 * TanStack Query -hookit liitteille (attachments)
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface LiiteInfo {
  id: number;
  nimi: string | null;
  roolinimi: string | null;
  tyyppi: string | null;
  sha: string | null;
}

export function useLiitteet(tositeId: number | undefined) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["liitteet", bookId, tositeId],
    queryFn: () =>
      api.get<LiiteInfo[]>(
        api.kirjanpitoPolku(`/tositteet/${tositeId}/liitteet`)
      ),
    enabled: !!bookId && !!tositeId,
  });
}

export function useUploadLiiteMutation(tositeId: number) {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (tiedosto: File) => {
      const fd = new FormData();
      fd.append("file", tiedosto, tiedosto.name);
      return api.uploadFile<{ id: number; sha: string }>(
        api.kirjanpitoPolku(`/tositteet/${tositeId}/liitteet`),
        fd
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["liitteet", bookId, tositeId],
      });
    },
  });
}

export function usePoistaLiiteMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (liiteId: number) =>
      api.delete<void>(api.kirjanpitoPolku(`/liitteet/${liiteId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["liitteet", bookId] });
    },
  });
}

export function useLiiteUrl(liiteId: number | null) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["liite-url", bookId, liiteId],
    queryFn: () =>
      api.get<{ url: string }>(api.kirjanpitoPolku(`/liitteet/${liiteId}/url`)),
    enabled: !!bookId && !!liiteId,
    staleTime: 10 * 60_000, // presigned URL kestää 15 min
  });
}
