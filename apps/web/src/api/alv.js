/**
 * TanStack Query -hookit ALV-ilmoituksille
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
export function useAlvLaskelma(alkupvm, loppupvm) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["alv", "laskelma", bookId, alkupvm, loppupvm],
        queryFn: () => api.get(api.kirjanpitoPolku(`/alv/laskelma?alkupvm=${alkupvm}&loppupvm=${loppupvm}`)),
        enabled: !!bookId && !!alkupvm && !!loppupvm,
    });
}
export function useAlvIlmoitukset() {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["alv", "ilmoitukset", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/alv")),
        enabled: !!bookId,
    });
}
export function useTallennaAlvMutation() {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: (data) => api.post(api.kirjanpitoPolku("/alv"), data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["alv", "ilmoitukset", bookId] });
        },
    });
}
export function useIlmoitaAlvMutation() {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: (id) => api.post(api.kirjanpitoPolku(`/alv/${id}/ilmoita`), {}),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["alv", "ilmoitukset", bookId] });
        },
    });
}
