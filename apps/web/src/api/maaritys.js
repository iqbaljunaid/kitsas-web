/**
 * Maaritys-API-hookit — asetukset, tilikartta, tilikaudet, tilinpäätös
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
// --- Asetukset ---
export function useAsetukset() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["asetukset", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/asetukset")),
        enabled: !!bookId,
    });
}
export function useTallennaAsetusMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ avain, arvo }) => api.put(api.kirjanpitoPolku(`/asetukset/${avain}`), { arvo }),
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ["asetukset", bookId] });
        },
    });
}
export function useTilikartta() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["tilit", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/tilit")),
        enabled: !!bookId,
    });
}
export function usePaivitaTiliMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ numero, json }) => api.put(api.kirjanpitoPolku(`/tilit/${numero}`), { json }),
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ["tilit", bookId] });
        },
    });
}
export function useTilikausiLista() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["tilikaudet", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/tilikaudet")),
        enabled: !!bookId,
    });
}
export function useLisaaTilikausiMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data) => api.post(api.kirjanpitoPolku("/tilikaudet"), data),
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ["tilikaudet", bookId] });
        },
    });
}
export function useTilinpaatokset() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["tilinpaatos", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/tilinpaatos")),
        enabled: !!bookId,
    });
}
export function useLukitseTilikausiMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (tilikausi) => api.post(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/lukitse`), {}),
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
        },
    });
}
export function useAvaaTilikausiMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (tilikausi) => api.post(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/avaa`), {}),
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
        },
    });
}
export function useTilinpaatosLaskelma(tilikausi) {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["tilinpaatos-laskelma", bookId, tilikausi],
        queryFn: () => api.get(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/laskelma`)),
        enabled: !!bookId && !!tilikausi,
    });
}
export function useSuljeTilitMutation() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (tilikausi) => api.post(api.kirjanpitoPolku(`/tilinpaatos/${tilikausi}/suljeTilit`), {}),
        onSuccess: (_, tilikausi) => {
            void qc.invalidateQueries({ queryKey: ["tilinpaatos", bookId] });
            void qc.invalidateQueries({
                queryKey: ["tilinpaatos-laskelma", bookId, tilikausi],
            });
            void qc.invalidateQueries({ queryKey: ["tositteet", bookId] });
        },
    });
}
