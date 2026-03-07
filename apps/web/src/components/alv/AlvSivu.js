import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * AlvSivu — ALV-ilmoitusten hallinta
 *
 * Laskelma: valitse kausi → näytä VAT-erittely → tallenna ilmoitus
 * Historia: aiemmat ilmoitukset listalla
 * Lähetys: placeholder (OmaVero API)
 */
import { useState } from "react";
import { Send, Save, ChevronDown, ChevronUp } from "lucide-react";
import { useAlvLaskelma, useAlvIlmoitukset, useTallennaAlvMutation, useIlmoitaAlvMutation, } from "../../api/alv.js";
function euroFormaatti(sentit) {
    if (sentit === 0)
        return "—";
    return (sentit / 100).toLocaleString("fi-FI", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) + " €";
}
function kausivali(vuosi, kvartaali) {
    const kk = (kvartaali - 1) * 3 + 1;
    const alku = `${vuosi}-${String(kk).padStart(2, "0")}-01`;
    const loppuKk = kk + 2;
    const loppuPaiva = new Date(vuosi, loppuKk, 0).getDate();
    const loppu = `${vuosi}-${String(loppuKk).padStart(2, "0")}-${loppuPaiva}`;
    return [alku, loppu];
}
export function AlvSivu() {
    const nyt = new Date();
    const [vuosi, setVuosi] = useState(nyt.getFullYear());
    const [kvartaali, setKvartaali] = useState(Math.ceil((nyt.getMonth() + 1) / 3));
    const [naytaHistoria, setNaytaHistoria] = useState(false);
    const [viesti, setViesti] = useState(null);
    const [alkupvm, loppupvm] = kausivali(vuosi, kvartaali);
    const { data: laskelma, isLoading: laskeeLoading } = useAlvLaskelma(alkupvm, loppupvm);
    const { data: historia } = useAlvIlmoitukset();
    const tallennaMutation = useTallennaAlvMutation();
    const ilmoitaMutation = useIlmoitaAlvMutation();
    const handleTallenna = async () => {
        if (!laskelma)
            return;
        await tallennaMutation.mutateAsync({
            alkupvm: laskelma.alkupvm,
            loppupvm: laskelma.loppupvm,
            json: {
                yhteenveto: laskelma.yhteenveto,
                erittely: laskelma.erittely,
            },
        });
        setViesti("VAT declaration saved.");
    };
    const handleIlmoita = async (id) => {
        const tulos = await ilmoitaMutation.mutateAsync(id);
        setViesti(tulos.viesti);
    };
    const vuodet = Array.from({ length: 5 }, (_, i) => nyt.getFullYear() - i);
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsx("div", { className: "bg-white border-b px-4 py-3", children: _jsx("h2", { className: "text-lg font-semibold", children: "VAT Declarations" }) }), _jsx("div", { className: "flex-1 overflow-auto p-4", children: _jsxs("div", { className: "max-w-2xl mx-auto space-y-5", children: [_jsxs("div", { className: "bg-white border rounded-lg p-4", children: [_jsx("h3", { className: "text-sm font-medium text-gray-700 mb-3", children: "Calculate VAT declaration" }), _jsxs("div", { className: "flex items-center gap-3", children: [_jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "Year" }), _jsx("select", { value: vuosi, onChange: (e) => setVuosi(parseInt(e.target.value)), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: vuodet.map((v) => (_jsx("option", { value: v, children: v }, v))) })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "Quarter" }), _jsxs("select", { value: kvartaali, onChange: (e) => setKvartaali(parseInt(e.target.value)), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: [_jsx("option", { value: 1, children: "Q1 (Jan\u2013Mar)" }), _jsx("option", { value: 2, children: "Q2 (Apr\u2013Jun)" }), _jsx("option", { value: 3, children: "Q3 (Jul\u2013Sep)" }), _jsx("option", { value: 4, children: "Q4 (Oct\u2013Dec)" })] })] }), _jsxs("span", { className: "text-xs text-gray-400", children: [alkupvm, " \u2014 ", loppupvm] })] })] }), laskeeLoading && (_jsx("p", { className: "text-gray-400 text-sm", children: "Calculating..." })), laskelma && (_jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "VAT breakdown" }) }), laskelma.erittely.length === 0 ? (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "No VAT transactions for this period." })) : (_jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Description" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600 w-20", children: "Field" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600 w-16", children: "VAT %" }), _jsx("th", { className: "text-right px-4 py-2 font-medium text-gray-600 w-28", children: "Base" }), _jsx("th", { className: "text-right px-4 py-2 font-medium text-gray-600 w-28", children: "VAT" })] }) }), _jsx("tbody", { children: laskelma.erittely.map((e, i) => (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsx("td", { className: "px-4 py-2", children: e.kuvaus }), _jsx("td", { className: "px-4 py-2 text-gray-500 font-mono text-xs", children: e.kentta }), _jsxs("td", { className: "px-4 py-2 text-gray-500", children: [e.alvprosentti ?? "0", "%"] }), _jsx("td", { className: "px-4 py-2 text-right font-mono", children: euroFormaatti(e.peruste) }), _jsx("td", { className: "px-4 py-2 text-right font-mono", children: euroFormaatti(e.vero) })] }, i))) }), _jsxs("tfoot", { className: "bg-gray-50 border-t", children: [_jsxs("tr", { className: "border-b", children: [_jsx("td", { colSpan: 4, className: "px-4 py-2 text-sm text-gray-600", children: "Total output VAT (sales)" }), _jsx("td", { className: "px-4 py-2 text-right font-mono font-medium", children: euroFormaatti(laskelma.yhteenveto.myyntiVerotYht) })] }), _jsxs("tr", { className: "border-b", children: [_jsx("td", { colSpan: 4, className: "px-4 py-2 text-sm text-gray-600", children: "Deductible input VAT (purchases)" }), _jsxs("td", { className: "px-4 py-2 text-right font-mono font-medium text-green-700", children: ["\u2212 ", euroFormaatti(laskelma.yhteenveto.ostoVehennettyYht)] })] }), _jsxs("tr", { children: [_jsx("td", { colSpan: 4, className: "px-4 py-2 text-sm font-semibold text-gray-700", children: laskelma.yhteenveto.maksettavaAlv >= 0
                                                                ? "VAT payable"
                                                                : "VAT refundable" }), _jsx("td", { className: `px-4 py-2 text-right font-mono font-semibold ${laskelma.yhteenveto.maksettavaAlv >= 0
                                                                ? "text-red-600"
                                                                : "text-green-700"}`, children: euroFormaatti(Math.abs(laskelma.yhteenveto.maksettavaAlv)) })] })] })] })), _jsx("div", { className: "px-4 py-3 border-t flex items-center justify-end gap-2", children: _jsxs("button", { onClick: () => void handleTallenna(), disabled: tallennaMutation.isPending, className: "flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors", children: [_jsx(Save, { className: "w-4 h-4" }), "Save declaration"] }) })] })), viesti && (_jsx("div", { className: "bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700", children: viesti })), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsxs("button", { onClick: () => setNaytaHistoria(!naytaHistoria), className: "w-full px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors", children: [_jsxs("span", { children: ["Saved declarations", historia && historia.length > 0 && (_jsxs("span", { className: "ml-2 text-xs text-gray-400", children: ["(", historia.length, ")"] }))] }), naytaHistoria ? (_jsx(ChevronUp, { className: "w-4 h-4 text-gray-400" })) : (_jsx(ChevronDown, { className: "w-4 h-4 text-gray-400" }))] }), naytaHistoria && (_jsx(_Fragment, { children: !historia || historia.length === 0 ? (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "No saved declarations." })) : (_jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Period" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Saved" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Status" }), _jsx("th", { className: "text-right px-4 py-2 font-medium text-gray-600", children: "Actions" })] }) }), _jsx("tbody", { children: historia.map((h) => {
                                                    const meta = h.json
                                                        ? JSON.parse(h.json)
                                                        : null;
                                                    return (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsxs("td", { className: "px-4 py-2 font-mono text-sm", children: [h.alkupvm, " \u2014 ", h.loppupvm] }), _jsx("td", { className: "px-4 py-2 text-gray-500 text-xs", children: new Date(h.luotu).toLocaleDateString("fi-FI") }), _jsx("td", { className: "px-4 py-2", children: meta?.tila === "lahetetty_placeholder" ? (_jsx("span", { className: "text-xs px-1.5 py-0.5 rounded bg-green-50 text-green-700", children: "Submitted" })) : (_jsx("span", { className: "text-xs px-1.5 py-0.5 rounded bg-yellow-50 text-yellow-700", children: "Saved" })) }), _jsx("td", { className: "px-4 py-2 text-right", children: meta?.tila !== "lahetetty_placeholder" && (_jsxs("button", { onClick: () => void handleIlmoita(h.id), disabled: ilmoitaMutation.isPending, className: "flex items-center gap-1 text-xs text-gray-400 hover:text-green-600 transition-colors ml-auto disabled:opacity-40", title: "Submit to Verohallinto", children: [_jsx(Send, { className: "w-3.5 h-3.5" }), "Submit"] })) })] }, h.id));
                                                }) })] })) }))] })] }) })] }));
}
