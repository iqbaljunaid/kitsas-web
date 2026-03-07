/**
 * TanStack Query -hookit liitteille (attachments)
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
export function useLiitteet(tositeId) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["liitteet", bookId, tositeId],
        queryFn: () => api.get(api.kirjanpitoPolku(`/tositteet/${tositeId}/liitteet`)),
        enabled: !!bookId && !!tositeId,
    });
}
export function useUploadLiiteMutation(tositeId) {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: (tiedosto) => {
            const fd = new FormData();
            fd.append("file", tiedosto, tiedosto.name);
            return api.uploadFile(api.kirjanpitoPolku(`/tositteet/${tositeId}/liitteet`), fd);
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
        mutationFn: (liiteId) => api.delete(api.kirjanpitoPolku(`/liitteet/${liiteId}`)),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["liitteet", bookId] });
        },
    });
}
export function useLiiteUrl(liiteId) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["liite-url", bookId, liiteId],
        queryFn: () => api.get(api.kirjanpitoPolku(`/liitteet/${liiteId}/url`)),
        enabled: !!bookId && !!liiteId,
        staleTime: 10 * 60_000, // presigned URL kestää 15 min
    });
}
