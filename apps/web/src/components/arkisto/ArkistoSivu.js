import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * ArkistoSivu — tilikauden arkistointi ja ZIP-lataus
 *
 * Listaa tilikaudet ja mahdollistaa kunkin tilikauden lataamisen
 * ZIP-arkistona (tositteet + viennit + tiedot).
 */
import { useState } from "react";
import { Download, Lock, Unlock, Archive } from "lucide-react";
import { useTilikaudet, arkistoUrl } from "../../api/arkisto.js";
import { useTilinpaatokset, useLukitseTilikausiMutation, useAvaaTilikausiMutation, } from "../../api/maaritys.js";
import { useAuthStore } from "../../stores/authStore.js";
export function ArkistoSivu() {
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const { data: kaudet, isLoading } = useTilikaudet();
    const { data: paatokset } = useTilinpaatokset();
    const lukisteMutation = useLukitseTilikausiMutation();
    const avaaMutation = useAvaaTilikausiMutation();
    const [viesti, setViesti] = useState(null);
    const paatosMap = new Map((paatokset ?? []).map((p) => [p.alkaa, p]));
    const handleLukitse = async (tilikausi) => {
        if (!confirm(`Lukita tilikausi ${tilikausi}? Lukittua tilikautta ei voi muokata.`))
            return;
        const tulos = await lukisteMutation.mutateAsync(tilikausi);
        setViesti(tulos.viesti ?? "Tilikausi lukittu");
    };
    const handleAvaa = async (tilikausi) => {
        if (!confirm(`Avata lukittu tilikausi ${tilikausi}?`))
            return;
        const tulos = await avaaMutation.mutateAsync(tilikausi);
        setViesti(tulos.viesti ?? "Tilikausi avattu");
    };
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsx("div", { className: "bg-white border-b px-4 py-3", children: _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Archive, { className: "w-5 h-5 text-gray-500" }), _jsx("h2", { className: "text-lg font-semibold", children: "Archive" })] }) }), _jsx("div", { className: "flex-1 overflow-auto p-4", children: _jsxs("div", { className: "max-w-2xl mx-auto space-y-4", children: [_jsx("div", { className: "bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700", children: "Download a fiscal year as a ZIP archive containing all vouchers, accounting entries, and attachment metadata. Lock a fiscal year to prevent further editing." }), viesti && (_jsx("div", { className: "bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700", children: viesti })), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "Fiscal years" }) }), isLoading && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "Loading..." })), !isLoading && (!kaudet || kaudet.length === 0) && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "No fiscal years found. Add a fiscal year in Settings." })), kaudet && kaudet.length > 0 && (_jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Period" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Status" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Closed" }), _jsx("th", { className: "text-right px-4 py-2 font-medium text-gray-600", children: "Actions" })] }) }), _jsx("tbody", { children: kaudet.map((k) => {
                                                const paatos = paatosMap.get(k.alkaa);
                                                const lukittu = paatos?.lukittu ?? false;
                                                return (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsxs("td", { className: "px-4 py-2.5 font-mono text-sm", children: [k.alkaa, " \u2014 ", k.loppuu] }), _jsx("td", { className: "px-4 py-2.5", children: lukittu ? (_jsxs("span", { className: "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-red-50 text-red-700", children: [_jsx(Lock, { className: "w-3 h-3" }), "Locked"] })) : (_jsxs("span", { className: "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-green-50 text-green-700", children: [_jsx(Unlock, { className: "w-3 h-3" }), "Open"] })) }), _jsx("td", { className: "px-4 py-2.5 text-gray-500 text-xs", children: paatos?.paatospvm ?? "—" }), _jsx("td", { className: "px-4 py-2.5", children: _jsxs("div", { className: "flex items-center justify-end gap-2", children: [_jsxs("a", { href: arkistoUrl(bookId, k.alkaa), download: `arkisto_${k.alkaa}.zip`, className: "inline-flex items-center gap-1 text-xs text-gray-500 hover:text-kitsas-600 transition-colors", title: "Download ZIP archive", children: [_jsx(Download, { className: "w-3.5 h-3.5" }), "ZIP"] }), lukittu ? (_jsxs("button", { onClick: () => void handleAvaa(k.alkaa), disabled: avaaMutation.isPending, className: "inline-flex items-center gap-1 text-xs text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40", title: "Unlock fiscal year", children: [_jsx(Unlock, { className: "w-3.5 h-3.5" }), "Unlock"] })) : (_jsxs("button", { onClick: () => void handleLukitse(k.alkaa), disabled: lukisteMutation.isPending, className: "inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40", title: "Lock fiscal year", children: [_jsx(Lock, { className: "w-3.5 h-3.5" }), "Lock"] }))] }) })] }, k.alkaa));
                                            }) })] }))] }), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "Import" }) }), _jsx("div", { className: "p-4 space-y-3", children: _jsx(TuontiOsio, { bookId: bookId }) })] })] }) })] }));
}
function TuontiOsio({ bookId }) {
    const [pdfTulos, setPdfTulos] = useState(null);
    const [tilioteTulos, setTilioteTulos] = useState(null);
    const [lataa, setLataa] = useState(false);
    const laheta = async (tyyppi, tiedosto) => {
        setLataa(true);
        try {
            const token = localStorage.getItem("token");
            const fd = new FormData();
            fd.append("file", tiedosto);
            const res = await fetch(`/api/v1/books/${bookId}/tuonti/${tyyppi}`, {
                method: "POST",
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: fd,
            });
            const data = (await res.json());
            if (tyyppi === "pdf")
                setPdfTulos(data);
            else
                setTilioteTulos(data);
        }
        catch {
            // virhe
        }
        finally {
            setLataa(false);
        }
    };
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "border rounded p-3", children: [_jsx("p", { className: "text-sm font-medium text-gray-700 mb-1", children: "PDF invoice import" }), _jsx("p", { className: "text-xs text-gray-500 mb-2", children: "Upload a PDF invoice to extract data (date, amount, reference)." }), _jsx("input", { type: "file", accept: ".pdf", disabled: lataa, onChange: (e) => {
                            const f = e.target.files?.[0];
                            if (f)
                                void laheta("pdf", f);
                        }, className: "text-sm text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border file:border-gray-300 file:text-xs file:bg-white file:hover:bg-gray-50" }), pdfTulos && (_jsx("pre", { className: "mt-2 text-xs bg-gray-50 rounded p-2 overflow-auto max-h-32", children: JSON.stringify(pdfTulos, null, 2) }))] }), _jsxs("div", { className: "border rounded p-3", children: [_jsx("p", { className: "text-sm font-medium text-gray-700 mb-1", children: "Bank statement import" }), _jsx("p", { className: "text-xs text-gray-500 mb-2", children: "Upload a TITO or CSV bank statement to parse transactions." }), _jsx("input", { type: "file", accept: ".csv,.txt,.tito", disabled: lataa, onChange: (e) => {
                            const f = e.target.files?.[0];
                            if (f)
                                void laheta("tiliote", f);
                        }, className: "text-sm text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border file:border-gray-300 file:text-xs file:bg-white file:hover:bg-gray-50" }), tilioteTulos && (_jsxs("div", { className: "mt-2", children: [_jsxs("p", { className: "text-xs text-gray-600", children: ["Found ", tilioteTulos.yhteensa?.tapahtumat ?? 0, " transactions"] }), _jsx("pre", { className: "text-xs bg-gray-50 rounded p-2 overflow-auto max-h-32 mt-1", children: JSON.stringify(tilioteTulos, null, 2) })] }))] })] }));
}
