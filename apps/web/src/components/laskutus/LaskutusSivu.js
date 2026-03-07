import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
/**
 * LaskutusSivu — myyntilaskujen hallinta
 *
 * Välilehdet: Ready/Sent | Drafts | All
 * Toiminnot: uusi lasku, muokkaa, lähetä, lataa FinVoice
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Download, Send, Eye, FileText } from "lucide-react";
import { useMyyntilaskut, useLahetaLaskuMutation, finvoiceUrl, laskuPdfUrl, } from "../../api/laskutus.js";
import { tositeTilaTeksti, TositeTila } from "@kitsas/domain";
import { useAuthStore } from "../../stores/authStore.js";
const VALILEHDET = [
    { avain: "active", otsikko: "Invoices", params: {} },
    { avain: "luonnos", otsikko: "Drafts", params: { tila: "luonnos" } },
    { avain: "kaikki", otsikko: "All", params: { tila: "kaikki" } },
];
function tilaBadge(tila) {
    if (tila >= TositeTila.LAHETETTYLASKU)
        return "bg-green-50 text-green-700";
    if (tila >= TositeTila.VALMISLASKU)
        return "bg-blue-50 text-blue-700";
    return "bg-yellow-50 text-yellow-700";
}
function LaskuRivi({ lasku, onLaheta, }) {
    const navigate = useNavigate();
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    return (_jsxs("tr", { className: "border-b hover:bg-gray-50 text-sm", children: [_jsxs("td", { className: "px-3 py-2 font-mono text-gray-500", children: [lasku.sarja, lasku.tunniste] }), _jsx("td", { className: "px-3 py-2 font-mono", children: lasku.laskupvm ?? lasku.pvm }), _jsx("td", { className: "px-3 py-2 font-mono text-gray-500", children: lasku.erapvm ?? "—" }), _jsx("td", { className: "px-3 py-2", children: lasku.otsikko ?? "—" }), _jsx("td", { className: "px-3 py-2 text-right font-mono", children: lasku.yhteensa
                    ? `${lasku.yhteensa.brutto.toFixed(2)} €`
                    : "—" }), _jsx("td", { className: "px-3 py-2", children: _jsx("span", { className: `text-xs px-1.5 py-0.5 rounded ${tilaBadge(lasku.tila ?? 0)}`, children: tositeTilaTeksti(lasku.tila ?? 0, "en") }) }), _jsx("td", { className: "px-3 py-2", children: _jsxs("div", { className: "flex items-center justify-end gap-1", children: [_jsx("button", { onClick: () => void navigate(`/laskutus/${lasku.id}`), className: "p-1 text-gray-400 hover:text-kitsas-600 transition-colors", title: "Open", children: _jsx(Eye, { className: "w-4 h-4" }) }), lasku.tila !== undefined && lasku.tila < TositeTila.LAHETETTYLASKU && (_jsx("button", { onClick: () => lasku.id && onLaheta(lasku.id), className: "p-1 text-gray-400 hover:text-green-600 transition-colors", title: "Send", children: _jsx(Send, { className: "w-4 h-4" }) })), _jsx("a", { href: laskuPdfUrl(bookId, lasku.id), download: true, className: "p-1 text-gray-400 hover:text-red-600 transition-colors", title: "Download PDF", children: _jsx(FileText, { className: "w-4 h-4" }) }), _jsx("a", { href: finvoiceUrl(bookId, lasku.id), download: true, className: "p-1 text-gray-400 hover:text-kitsas-600 transition-colors", title: "Download FinVoice XML", children: _jsx(Download, { className: "w-4 h-4" }) })] }) })] }));
}
export function LaskutusSivu() {
    const navigate = useNavigate();
    const [aktiivinen, setAktiivinen] = useState("active");
    const valilehti = VALILEHDET.find((v) => v.avain === aktiivinen);
    const { data: laskut, isLoading } = useMyyntilaskut(valilehti.params);
    const lahetaMutation = useLahetaLaskuMutation();
    const handleLaheta = (id) => {
        const email = window.prompt("Enter recipient email address (leave blank for FinVoice only):");
        if (email === null)
            return; // cancelled
        lahetaMutation.mutate({ id, email: email || undefined });
    };
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "bg-white border-b px-4 py-3 flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("h2", { className: "text-lg font-semibold", children: "Invoicing" }), _jsx("p", { className: "text-sm text-gray-500 mt-0.5", children: laskut ? `${laskut.length} invoice${laskut.length !== 1 ? "s" : ""}` : "" })] }), _jsxs("button", { onClick: () => void navigate("/laskutus/uusi"), className: "flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors", children: [_jsx(Plus, { className: "w-4 h-4" }), "New invoice"] })] }), _jsx("div", { className: "bg-white border-b flex", children: VALILEHDET.map((v) => (_jsxs("button", { onClick: () => setAktiivinen(v.avain), className: `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${aktiivinen === v.avain
                        ? "border-kitsas-600 text-kitsas-700"
                        : "border-transparent text-gray-500 hover:text-gray-700"}`, children: [v.otsikko, laskut && aktiivinen === v.avain && (_jsxs("span", { className: "ml-1.5 text-xs text-gray-400", children: ["(", laskut.length, ")"] }))] }, v.avain))) }), _jsx("div", { className: "flex-1 overflow-auto", children: isLoading ? (_jsx("p", { className: "text-gray-400 text-sm p-4", children: "Loading..." })) : (_jsxs("table", { className: "w-full text-sm border-collapse", children: [_jsx("thead", { className: "bg-gray-50 sticky top-0 z-10", children: _jsxs("tr", { className: "border-b", children: [_jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-20", children: "Number" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "Invoice date" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "Due date" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600", children: "Description" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-28", children: "Total" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "Status" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-24", children: "Actions" })] }) }), _jsx("tbody", { children: !laskut || laskut.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 7, className: "text-center text-gray-400 py-8", children: "No invoices" }) })) : (laskut.map((l) => (_jsx(LaskuRivi, { lasku: l, onLaheta: handleLaheta }, l.id)))) })] })) }), lahetaMutation.isSuccess && (_jsx("div", { className: "bg-green-50 border-t border-green-200 px-4 py-2 text-sm text-green-700", children: lahetaMutation.data?.viesti ?? "Invoice sent" })), lahetaMutation.isError && (_jsxs("div", { className: "bg-red-50 border-t border-red-200 px-4 py-2 text-sm text-red-700", children: ["Send failed: ", lahetaMutation.error?.message] }))] }));
}
