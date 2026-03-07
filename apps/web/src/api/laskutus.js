/**
 * TanStack Query -hookit myyntilaskutukselle
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
const avaimet = {
    lista: (bookId, params) => ["myyntilasku", bookId, params],
    yksi: (bookId, id) => ["myyntilasku", bookId, id],
};
export function useMyyntilaskut(params) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: avaimet.lista(bookId ?? "", params),
        queryFn: () => {
            const polku = api.kirjanpitoPolku("/myyntilasku");
            const qs = params ? "?" + new URLSearchParams(params).toString() : "";
            return api.get(polku + qs);
        },
        enabled: !!bookId,
    });
}
export function useMyyntilasku(id) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: avaimet.yksi(bookId ?? "", id ?? 0),
        queryFn: () => api.get(api.kirjanpitoPolku(`/myyntilasku/${id}`)),
        enabled: !!bookId && !!id,
    });
}
export function useUusiLaskuMutation() {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: (lasku) => api.post(api.kirjanpitoPolku("/myyntilasku"), lasku),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
        },
    });
}
export function usePaivitaLaskuMutation() {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: ({ id, lasku }) => api.put(api.kirjanpitoPolku(`/myyntilasku/${id}`), lasku),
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
        mutationFn: ({ id, tila }) => api.patch(api.kirjanpitoPolku(`/myyntilasku/${id}`), { tila }),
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
        mutationFn: ({ id, email }) => api.post(api.kirjanpitoPolku(`/myyntilasku/${id}/laheta`), { email, tapa: email ? "email" : "finvoice" }),
        onSuccess: (_, { id }) => {
            queryClient.invalidateQueries({ queryKey: ["myyntilasku", bookId] });
            queryClient.invalidateQueries({ queryKey: avaimet.yksi(bookId ?? "", id) });
        },
    });
}
/** Palauta FinVoice-XML latausUrl */
export function finvoiceUrl(bookId, id) {
    return `/api/v1/books/${bookId}/myyntilasku/${id}/finvoice`;
}
/** Palauta invoice PDF latausUrl */
export function laskuPdfUrl(bookId, id) {
    return `/api/v1/books/${bookId}/myyntilasku/${id}/pdf`;
}
