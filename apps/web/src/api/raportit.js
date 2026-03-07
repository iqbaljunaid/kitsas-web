/**
 * TanStack Query -hookit raporteille
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
export function useRaporttiLista(kieli = "en") {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["raportit", "lista", bookId, kieli],
        queryFn: () => api.get(api.kirjanpitoPolku(`/raportit?kieli=${kieli}`)),
        enabled: !!bookId,
    });
}
export function useRaportti(tyyppi, alkupvm, loppupvm, kieli = "en") {
    const bookId = useAuthStore((s) => s.bookId);
    return useQuery({
        queryKey: ["raportit", bookId, tyyppi, alkupvm, loppupvm, kieli],
        queryFn: () => {
            const qs = new URLSearchParams({
                alkupvm,
                loppupvm,
                kieli,
            }).toString();
            return api.get(api.kirjanpitoPolku(`/raportit/${encodeURIComponent(tyyppi)}?${qs}`));
        },
        enabled: !!bookId && !!tyyppi && !!alkupvm && !!loppupvm,
    });
}
