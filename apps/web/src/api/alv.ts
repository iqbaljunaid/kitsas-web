/**
 * TanStack Query -hookit ALV-ilmoituksille
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client.js";
import { useAuthStore } from "../stores/authStore.js";

export interface AlvErittely {
  alvkoodi: number;
  alvprosentti: string | null;
  kuvaus: string;
  kentta: string;
  peruste: number;
  vero: number;
}

export interface AlvLaskelma {
  alkupvm: string;
  loppupvm: string;
  erittely: AlvErittely[];
  yhteenveto: {
    myyntiVerotYht: number;
    ostoVehennettyYht: number;
    maksettavaAlv: number;
    palautettavaAlv: number;
  };
}

export interface AlvIlmoitus {
  id: number;
  alkupvm: string;
  loppupvm: string;
  json: string | null;
  luotu: string;
}

export function useAlvLaskelma(alkupvm: string, loppupvm: string) {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["alv", "laskelma", bookId, alkupvm, loppupvm],
    queryFn: () =>
      api.get<AlvLaskelma>(
        api.kirjanpitoPolku(
          `/alv/laskelma?alkupvm=${alkupvm}&loppupvm=${loppupvm}`
        )
      ),
    enabled: !!bookId && !!alkupvm && !!loppupvm,
  });
}

export function useAlvIlmoitukset() {
  const bookId = useAuthStore((s) => s.bookId);
  return useQuery({
    queryKey: ["alv", "ilmoitukset", bookId],
    queryFn: () => api.get<AlvIlmoitus[]>(api.kirjanpitoPolku("/alv")),
    enabled: !!bookId,
  });
}

export function useTallennaAlvMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (data: {
      alkupvm: string;
      loppupvm: string;
      json?: Record<string, unknown>;
    }) => api.post<AlvIlmoitus>(api.kirjanpitoPolku("/alv"), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alv", "ilmoitukset", bookId] });
    },
  });
}

export function useIlmoitaAlvMutation() {
  const queryClient = useQueryClient();
  const bookId = useAuthStore((s) => s.bookId);

  return useMutation({
    mutationFn: (id: number) =>
      api.post<{ ok: boolean; viesti: string }>(
        api.kirjanpitoPolku(`/alv/${id}/ilmoita`),
        {}
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alv", "ilmoitukset", bookId] });
    },
  });
}
