/**
 * Arkisto-API-hookit — tilikauden arkistointi
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";
export function useTilikaudet() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return useQuery({
        queryKey: ["arkisto", bookId],
        queryFn: () => api.get(api.kirjanpitoPolku("/arkisto")),
        enabled: !!bookId,
    });
}
export function arkistoUrl(bookId, tilikausi) {
    return `/api/v1/books/${bookId}/arkisto/${tilikausi}`;
}
