/**
 * API-asiakas — fetch-pohjainen HTTP-asiakas
 * Lisää Authorization-headerin automaattisesti.
 */
import { useAuthStore } from "../stores/authStore.js";

const BASE_URL = "/api/v1";

export class ApiVirhe extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "ApiVirhe";
  }
}

async function hae<T>(
  polku: string,
  options: RequestInit = {}
): Promise<T> {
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
    throw new ApiVirhe(
      vastaus.status,
      (data as { virhe?: string }).virhe ?? vastaus.statusText
    );
  }

  if (vastaus.status === 204) return undefined as T;
  return vastaus.json() as Promise<T>;
}

export const api = {
  get: <T>(polku: string) => hae<T>(polku),

  post: <T>(polku: string, data: unknown) =>
    hae<T>(polku, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  put: <T>(polku: string, data: unknown) =>
    hae<T>(polku, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  patch: <T>(polku: string, data: unknown) =>
    hae<T>(polku, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  delete: <T>(polku: string) => hae<T>(polku, { method: "DELETE" }),

  /** Multipart file upload — ei JSON Content-Type */
  uploadFile: async <T>(polku: string, formData: FormData): Promise<T> => {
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
      throw new ApiVirhe(
        vastaus.status,
        (data as { virhe?: string }).virhe ?? vastaus.statusText
      );
    }
    if (vastaus.status === 204) return undefined as T;
    return vastaus.json() as Promise<T>;
  },

  /** Auth-aware file download — fetches with JWT then triggers browser save dialog */
  downloadFile: async (url: string, filename: string): Promise<void> => {
    const { token, bookToken } = useAuthStore.getState();
    const kaytettyToken = bookToken ?? token;
    const vastaus = await fetch(url, {
      headers: {
        ...(kaytettyToken && { Authorization: `Bearer ${kaytettyToken}` }),
      },
      credentials: "include",
    });
    if (!vastaus.ok) {
      const data = await vastaus.json().catch(() => ({}));
      throw new ApiVirhe(
        vastaus.status,
        (data as { virhe?: string }).virhe ?? vastaus.statusText
      );
    }
    const blob = await vastaus.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objectUrl);
  },

  /** Palauta kirjanpito-prefiksi nykyiselle kirjanpidolle */
  kirjanpitoPolku: (alipolku: string): string => {
    const { bookId } = useAuthStore.getState();
    if (!bookId) throw new Error("Kirjanpitoa ei valittu");
    return `/books/${bookId}${alipolku}`;
  },
};
