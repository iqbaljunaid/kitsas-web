import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
export function KirjautumisLomake() {
    const navigate = useNavigate();
    const kirjaudu = useAuthStore((s) => s.kirjaudu);
    const { register, handleSubmit, formState: { errors }, setError, } = useForm({
        resolver: zodResolver(kirjautumisSchema),
    });
    const kirjauduMutation = useMutation({
        mutationFn: (data) => api.post("/auth/token", data),
        onSuccess: (data) => {
            kirjaudu(data.token, data.email, data.isAdmin ?? false);
            void navigate("/");
        },
        onError: (virhe) => {
            setError("root", { message: virhe.message });
        },
    });
    return (_jsx("div", { className: "min-h-screen flex items-center justify-center bg-gray-50", children: _jsx("div", { className: "w-full max-w-md", children: _jsxs("div", { className: "bg-white rounded-xl shadow-md p-8", children: [_jsx("h1", { className: "text-2xl font-bold text-kitsas-700 mb-2", children: "Kitsas" }), _jsx("p", { className: "text-gray-500 mb-6", children: "Bookkeeping software" }), _jsxs("form", { onSubmit: handleSubmit((data) => kirjauduMutation.mutate(data)), className: "space-y-4", children: [_jsxs("div", { children: [_jsx("label", { htmlFor: "email", className: "block text-sm font-medium text-gray-700 mb-1", children: "Email address" }), _jsx("input", { id: "email", type: "email", autoComplete: "email", className: "w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-kitsas-500", ...register("email") }), errors.email && (_jsx("p", { className: "text-red-600 text-sm mt-1", children: errors.email.message }))] }), _jsxs("div", { children: [_jsx("label", { htmlFor: "salasana", className: "block text-sm font-medium text-gray-700 mb-1", children: "Password" }), _jsx("input", { id: "salasana", type: "password", autoComplete: "current-password", className: "w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-kitsas-500", ...register("salasana") }), errors.salasana && (_jsx("p", { className: "text-red-600 text-sm mt-1", children: errors.salasana.message }))] }), errors.root && (_jsx("div", { className: "bg-red-50 border border-red-200 rounded-lg px-3 py-2", children: _jsx("p", { className: "text-red-700 text-sm", children: errors.root.message }) })), _jsx("button", { type: "submit", disabled: kirjauduMutation.isPending, className: "w-full bg-kitsas-600 hover:bg-kitsas-700 text-white font-medium py-2 px-4 rounded-lg transition-colors disabled:opacity-60", children: kirjauduMutation.isPending ? "Signing in..." : "Sign in" })] })] }) }) }));
}
