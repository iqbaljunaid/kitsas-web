/**
 * API-asiakas — fetch-pohjainen HTTP-asiakas
 * Lisää Authorization-headerin automaattisesti.
 */
import { useAuthStore } from "../stores/authStore.js";
const BASE_URL = "/api/v1";
export class ApiVirhe extends Error {
    statusCode;
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
        this.name = "ApiVirhe";
    }
}
async function hae(polku, options = {}) {
    const { token, bookToken } = useAuthStore.getState();
    const kaytettyToken = bookToken ?? token;
    const vastaus = await fetch(`${BASE_URL}${polku}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(kaytettyToken && { Authorization: `Bearer ${kaytettyToken}` }),
            ...options.headers,
        },
        credentials: "include",
    });
    if (!vastaus.ok) {
        const data = await vastaus.json().catch(() => ({}));
        throw new ApiVirhe(vastaus.status, data.virhe ?? vastaus.statusText);
    }
    if (vastaus.status === 204)
        return undefined;
    return vastaus.json();
}
export const api = {
    get: (polku) => hae(polku),
    post: (polku, data) => hae(polku, {
        method: "POST",
        body: JSON.stringify(data),
    }),
    put: (polku, data) => hae(polku, {
        method: "PUT",
        body: JSON.stringify(data),
    }),
    patch: (polku, data) => hae(polku, {
        method: "PATCH",
        body: JSON.stringify(data),
    }),
    delete: (polku) => hae(polku, { method: "DELETE" }),
    /** Multipart file upload — ei JSON Content-Type */
    uploadFile: async (polku, formData) => {
        const { token, bookToken } = useAuthStore.getState();
        const kaytettyToken = bookToken ?? token;
        const vastaus = await fetch(`${BASE_URL}${polku}`, {
            method: "POST",
            body: formData,
            headers: {
                ...(kaytettyToken && { Authorization: `Bearer ${kaytettyToken}` }),
            },
            credentials: "include",
        });
        if (!vastaus.ok) {
            const data = await vastaus.json().catch(() => ({}));
            throw new ApiVirhe(vastaus.status, data.virhe ?? vastaus.statusText);
        }
        if (vastaus.status === 204)
            return undefined;
        return vastaus.json();
    },
    /** Palauta kirjanpito-prefiksi nykyiselle kirjanpidolle */
    kirjanpitoPolku: (alipolku) => {
        const { bookId } = useAuthStore.getState();
        if (!bookId)
            throw new Error("Kirjanpitoa ei valittu");
        return `/books/${bookId}${alipolku}`;
    },
};
