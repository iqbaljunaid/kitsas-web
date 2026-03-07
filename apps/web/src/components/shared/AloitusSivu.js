import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * AloitusSivu — kirjanpidon valinta kirjautumisen jälkeen
 */
import { useQuery, useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuthStore } from "../../stores/authStore.js";
export function AloitusSivu() {
    const navigate = useNavigate();
    const { email, kirjauduUlos, asetaKirjanpito } = useAuthStore();
    const { data: kirjanpidot, isLoading } = useQuery({
        queryKey: ["books"],
        queryFn: () => api.get("/books"),
    });
    const valitseMutation = useMutation({
        mutationFn: (bookId) => api.post(`/books/${bookId}/access`, {}),
        onSuccess: (data, bookId) => {
            asetaKirjanpito(bookId, data.token);
            void navigate("/kirjaus");
        },
    });
    return (_jsxs("div", { className: "min-h-screen bg-gray-50 flex flex-col", children: [_jsxs("header", { className: "bg-white border-b px-6 py-4 flex justify-between items-center", children: [_jsx("h1", { className: "text-xl font-bold text-kitsas-700", children: "Kitsas" }), _jsxs("div", { className: "flex items-center gap-4", children: [_jsx("span", { className: "text-sm text-gray-500", children: email }), _jsx("button", { onClick: kirjauduUlos, className: "text-sm text-gray-600 hover:text-gray-900", children: "Log out" })] })] }), _jsxs("main", { className: "flex-1 max-w-2xl mx-auto w-full px-4 py-12", children: [_jsx("h2", { className: "text-2xl font-semibold mb-6", children: "Select ledger" }), isLoading && (_jsx("p", { className: "text-gray-500", children: "Loading ledgers..." })), _jsx("div", { className: "space-y-3", children: kirjanpidot?.map((kp) => (_jsxs("button", { onClick: () => valitseMutation.mutate(kp.id), disabled: valitseMutation.isPending, className: "w-full bg-white border rounded-lg px-4 py-4 text-left hover:border-kitsas-500 hover:shadow-sm transition-all", children: [_jsx("div", { className: "font-medium text-gray-900", children: kp.nimi }), _jsx("div", { className: "text-sm text-gray-500 mt-1", children: kp.tyyppi === "yritys"
                                        ? "Company"
                                        : kp.tyyppi === "yhdistys"
                                            ? "Association"
                                            : "Housing company" })] }, kp.id))) })] })] }));
}
