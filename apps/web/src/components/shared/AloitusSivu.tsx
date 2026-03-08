/**
 * AloitusSivu — kirjanpidon valinta kirjautumisen jälkeen
 */
import { useQuery, useMutation } from "@tanstack/react-query";
import { NavLink, useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuthStore } from "../../stores/authStore.js";

interface KirjanpitoRivi {
  id: string;
  nimi: string;
  tyyppi: "yritys" | "yhdistys" | "asoy";
  oikeudet: string;
}

export function AloitusSivu() {
  const navigate = useNavigate();
  const { email, kirjauduUlos, isAdmin, asetaKirjanpito } = useAuthStore();

  const { data: kirjanpidot, isLoading } = useQuery({
    queryKey: ["books"],
    queryFn: () => api.get<KirjanpitoRivi[]>("/books"),
  });

  const valitseMutation = useMutation({
    mutationFn: (bookId: string) =>
      api.post<{ token: string }>(`/books/${bookId}/access`, {}),
    onSuccess: (data, bookId) => {
      asetaKirjanpito(bookId, data.token);
      void navigate("/kirjaus");
    },
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-kitsas-700">Kitsas</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">{email}</span>
          {isAdmin && (
            <NavLink
              to="/admin"
              className="text-sm text-kitsas-600 hover:text-kitsas-800 font-medium"
            >
              Admin
            </NavLink>
          )}
          <button
            onClick={kirjauduUlos}
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-12">
        <h2 className="text-2xl font-semibold mb-2">Select ledger</h2>
        <p className="text-gray-500 text-sm mb-6">Choose a ledger to start working.</p>

        {isLoading && (
          <p className="text-gray-500">Loading ledgers...</p>
        )}

        <ul className="space-y-3">
          {kirjanpidot?.map((kp) => (
            <li key={kp.id}>
              <button
                onClick={() => valitseMutation.mutate(kp.id)}
                disabled={valitseMutation.isPending}
                className="w-full bg-white border rounded-lg px-4 py-4 text-left hover:border-kitsas-500 hover:shadow-sm transition-all"
              >
                <div className="font-medium text-gray-900">{kp.nimi}</div>
                <div className="text-sm text-gray-500 mt-1">
                  {kp.tyyppi === "yritys"
                    ? "Company"
                    : kp.tyyppi === "yhdistys"
                      ? "Association"
                      : "Housing company"}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
