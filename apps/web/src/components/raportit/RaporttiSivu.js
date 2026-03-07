import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * RaporttiSivu — kirjanpitoraporttien näyttäminen
 *
 * Tukee kaikkia raportit.json DSL -raporttityyppejä:
 * tulos/yleinen, tase/yleinen, jne.
 * Formataatit: näyttö + CSV-lataus
 */
import { useState } from "react";
import { Download, RefreshCw, FileText } from "lucide-react";
import { useRaporttiLista, useRaportti } from "../../api/raportit.js";
import { useAuthStore } from "../../stores/authStore.js";
function euroFormaatti(sentit, negatiivinen) {
    // negatiivinen-lippu: kulurivi — näytä itseisarvo (kustannus näytetään positiivisena)
    const arvo = negatiivinen ? -sentit : sentit;
    if (arvo === 0)
        return "—";
    const eur = arvo / 100;
    return eur.toLocaleString("fi-FI", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) + " €";
}
function RaporttiRiviKomponentti({ rivi }) {
    const [auki, setAuki] = useState(false);
    const sisennys = `pl-${(rivi.taso ?? 0) * 4 + 3}`;
    const arvoTeksti = euroFormaatti(rivi.saldo, rivi.negatiivinen);
    const onNolla = rivi.saldo === 0;
    return (_jsxs(_Fragment, { children: [_jsxs("tr", { className: `border-b ${rivi.onValiyhteensa ? "bg-gray-50" : "hover:bg-gray-50"} ${rivi.tilit ? "cursor-pointer" : ""}`, onClick: () => rivi.tilit && setAuki(!auki), children: [_jsxs("td", { className: `py-1.5 pr-3 text-sm ${sisennys} ${rivi.tyyli === "bold" ? "font-semibold" : ""} ${onNolla ? "text-gray-400" : ""}`, children: [rivi.tilit && (_jsx("span", { className: "mr-1 text-xs text-gray-400", children: auki ? "▾" : "▸" })), rivi.label] }), _jsx("td", { className: `py-1.5 pl-3 text-right font-mono text-sm w-32 ${rivi.tyyli === "bold" ? "font-semibold" : ""} ${onNolla ? "text-gray-400" : ""}`, children: arvoTeksti })] }), auki &&
                rivi.tilit?.map((t) => (_jsxs("tr", { className: "bg-blue-50/50 border-b", children: [_jsxs("td", { className: `py-1 pr-3 text-xs text-gray-600 pl-${(rivi.taso ?? 0) * 4 + 7}`, children: [t.numero, " ", t.nimi] }), _jsx("td", { className: "py-1 pl-3 text-right font-mono text-xs text-gray-600 w-32", children: euroFormaatti(t.saldo, rivi.negatiivinen) })] }, t.numero)))] }));
}
export function RaporttiSivu() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const [raporttiTyyppi, setRaporttiTyyppi] = useState("tulos/yleinen");
    const [alkupvm, setAlkupvm] = useState(new Date().getFullYear() + "-01-01");
    const [loppupvm, setLoppupvm] = useState(new Date().toISOString().slice(0, 10));
    const { data: lista } = useRaporttiLista("en");
    const { data: raportti, isLoading, refetch, isError, error, } = useRaportti(raporttiTyyppi, alkupvm, loppupvm, "en");
    const csvUrl = `/api/v1/books/${bookId}/raportit/${encodeURIComponent(raporttiTyyppi)}?alkupvm=${alkupvm}&loppupvm=${loppupvm}&kieli=en&fmt=csv`;
    const pdfUrl = `/api/v1/books/${bookId}/raportit/${encodeURIComponent(raporttiTyyppi)}?alkupvm=${alkupvm}&loppupvm=${loppupvm}&kieli=en&fmt=pdf`;
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "bg-white border-b px-4 py-3", children: [_jsxs("div", { className: "flex items-center justify-between mb-3", children: [_jsx("h2", { className: "text-lg font-semibold", children: "Reports" }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx("button", { onClick: () => void refetch(), disabled: isLoading, className: "p-1.5 text-gray-400 hover:text-kitsas-600 transition-colors disabled:opacity-40", title: "Refresh", children: _jsx(RefreshCw, { className: `w-4 h-4 ${isLoading ? "animate-spin" : ""}` }) }), _jsxs("a", { href: pdfUrl, download: true, className: "flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 transition-colors", children: [_jsx(FileText, { className: "w-4 h-4" }), "PDF"] }), _jsxs("a", { href: csvUrl, download: true, className: "flex items-center gap-1.5 text-sm text-gray-500 hover:text-kitsas-600 transition-colors", children: [_jsx(Download, { className: "w-4 h-4" }), "CSV"] })] })] }), _jsxs("div", { className: "flex items-center gap-3 flex-wrap", children: [_jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "Report" }), _jsx("select", { value: raporttiTyyppi, onChange: (e) => setRaporttiTyyppi(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: lista?.map((r) => (_jsx("option", { value: r.tyyppi, children: r.nimi }, r.tyyppi))) })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "From" }), _jsx("input", { type: "date", value: alkupvm, onChange: (e) => setAlkupvm(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "To" }), _jsx("input", { type: "date", value: loppupvm, onChange: (e) => setLoppupvm(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] })] })] }), _jsxs("div", { className: "flex-1 overflow-auto p-4", children: [isLoading && (_jsx("p", { className: "text-gray-400 text-sm", children: "Loading..." })), isError && (_jsx("p", { className: "text-red-500 text-sm", children: error.message })), raportti && (_jsxs("div", { className: "max-w-2xl mx-auto", children: [_jsxs("div", { className: "mb-4", children: [_jsx("h3", { className: "text-base font-semibold", children: raportti.nimi }), _jsxs("p", { className: "text-xs text-gray-500 mt-0.5", children: [raportti.alkupvm, " \u2014 ", raportti.loppupvm] })] }), _jsx("table", { className: "w-full border-collapse", children: _jsx("tbody", { children: raportti.rivit.map((rivi, i) => (_jsx(RaporttiRiviKomponentti, { rivi: rivi }, i))) }) }), raportti.rivit.length === 0 && (_jsx("p", { className: "text-gray-400 text-sm text-center py-8", children: "No accounting entries for this period." }))] }))] })] }));
}
