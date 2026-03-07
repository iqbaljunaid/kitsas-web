/**
 * Kirjautumislomake
 */
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useAuthStore } from "../../stores/authStore.js";

const kirjautumisSchema = z.object({
  email: z.string().email("Enter your email address"),
  salasana: z.string().min(8, "At least 8 characters"),
});

type KirjautumisData = z.infer<typeof kirjautumisSchema>;

export function KirjautumisLomake() {
  const navigate = useNavigate();
  const kirjaudu = useAuthStore((s) => s.kirjaudu);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<KirjautumisData>({
    resolver: zodResolver(kirjautumisSchema),
  });

  const kirjauduMutation = useMutation({
    mutationFn: (data: KirjautumisData) =>
      api.post<{ token: string; email: string; isAdmin?: boolean }>("/auth/token", data),
    onSuccess: (data) => {
      kirjaudu(data.token, data.email, data.isAdmin ?? false);
      void navigate("/");
    },
    onError: (virhe) => {
      setError("root", { message: virhe.message });
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-md p-8">
          <h1 className="text-2xl font-bold text-kitsas-700 mb-2">Kitsas</h1>
          <p className="text-gray-500 mb-6">Bookkeeping software</p>

          <form
            onSubmit={handleSubmit((data) => kirjauduMutation.mutate(data))}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-kitsas-500"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="salasana"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Password
              </label>
              <input
                id="salasana"
                type="password"
                autoComplete="current-password"
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-kitsas-500"
                {...register("salasana")}
              />
              {errors.salasana && (
                <p className="text-red-600 text-sm mt-1">
                  {errors.salasana.message}
                </p>
              )}
            </div>

            {errors.root && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <p className="text-red-700 text-sm">{errors.root.message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={kirjauduMutation.isPending}
              className="w-full bg-kitsas-600 hover:bg-kitsas-700 text-white font-medium py-2 px-4 rounded-lg transition-colors disabled:opacity-60"
            >
              {kirjauduMutation.isPending ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
