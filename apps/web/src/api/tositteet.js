/**
 * TanStack Query -hookit tositteille
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
export const tositeAvaimet = {
    kaikki: (bookId, params) => ["tositteet", bookId, params],
    yksi: (bookId, id) => ["tositteet", bookId, id],
};
/** Hae tositteen lista */
export function useTositteet(params) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: tositeAvaimet.kaikki(bookId ?? "", params),
        queryFn: () => {
            const polku = api.kirjanpitoPolku("/tositteet");
            const qs = params ? "?" + new URLSearchParams(params).toString() : "";
            return api.get(polku + qs);
        },
        enabled: !!bookId,
    });
}
/** Hae yksittäinen tosite */
export function useTosite(id) {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: tositeAvaimet.yksi(bookId ?? "", id),
        queryFn: () => api.get(api.kirjanpitoPolku(`/tositteet/${id}`)),
        enabled: !!bookId && id > 0,
    });
}
/** Tallenna tosite */
export function useTallennaTositeMutation() {
    const queryClient = useQueryClient();
    const bookId = useAuthStore((s) => s.bookId);
    return useMutation({
        mutationFn: async (tosite) => {
            const polku = api.kirjanpitoPolku("/tositteet");
            if (tosite.id) {
                return api.put(`${polku}/${tosite.id}`, tosite);
            }
            return api.post(polku, tosite);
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
        mutationFn: ({ id, tila }) => api.patch(api.kirjanpitoPolku(`/tositteet/${id}`), { tila }),
        onSuccess: (_, { id }) => {
            queryClient.invalidateQueries({ queryKey: ["tositteet", bookId] });
            queryClient.invalidateQueries({
                queryKey: tositeAvaimet.yksi(bookId ?? "", id),
            });
        },
    });
}
