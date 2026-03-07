import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * ViennitTaulukko — debet/kredit-vientien muokkaustaulukko
 *
 * Phase 2: TanStack Table -pohjainen toteutus tili-nimillä, ALV-koodilla
 * ja kohdennus-valinnalla. Vastaa Qt-ohjelman ViennitView + delegaatit.
 */
import { useKirjausStore } from "../../stores/kirjausStore.js";
import { useTilit, useKohdennukset } from "../../api/init.js";
/** Parsi tilin nimi json-kentästä */
function tilinNimi(json) {
    if (!json)
        return "";
    try {
        const d = JSON.parse(json);
        return d.nimi?.["en"] ?? d.nimi?.["fi"] ?? "";
    }
    catch {
        return "";
    }
}
/** Parsi kohdennus-nimi json-kentästä */
function kohdennusNimi(json) {
    if (!json)
        return "";
    try {
        const d = JSON.parse(json);
        return d.nimi?.["en"] ?? d.nimi?.["fi"] ?? "";
    }
    catch {
        return "";
    }
}
const ALV_VAIHTOEHDOT = [
    { koodi: 0, selite: "—" },
    { koodi: 11, selite: "Sales net" },
    { koodi: 21, selite: "Purchase net" },
    { koodi: 12, selite: "EU supply" },
    { koodi: 22, selite: "EU acquisition" },
    { koodi: 16, selite: "Sales gross" },
    { koodi: 27, selite: "Purchase gross" },
];
function EuroSyotto({ arvo, onChange, placeholder, }) {
    const nakyvaArvo = arvo !== undefined ? (Number(arvo) / 100).toFixed(2) : "";
    return (_jsx("input", { type: "number", step: "0.01", min: "0", value: nakyvaArvo, placeholder: placeholder ?? "0.00", onChange: (e) => {
            const val = parseFloat(e.target.value);
            if (isNaN(val) || val === 0) {
                onChange(undefined);
            }
            else {
                onChange(BigInt(Math.round(val * 100)));
            }
        }, className: "w-full text-right font-mono text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded" }));
}
export function ViennitTaulukko() {
    const { tosite, paivitaVienti, lisaaVienti, poistaVienti, laskeYhteissummat } = useKirjausStore();
    const tilit = useTilit();
    const kohdennukset = useKohdennukset();
    const viennit = tosite?.viennit ?? [];
    const handleMuutos = (indeksi, muutos) => {
        paivitaVienti(indeksi, muutos);
        laskeYhteissummat();
    };
    const handleLisaaRivi = () => {
        lisaaVienti({ tili: 0 });
    };
    const handlePoista = (indeksi) => {
        poistaVienti(indeksi);
        laskeYhteissummat();
    };
    return (_jsxs("div", { className: "h-full flex flex-col overflow-hidden", children: [_jsx("div", { className: "overflow-auto flex-1", children: _jsxs("table", { className: "w-full text-sm border-collapse", children: [_jsx("thead", { className: "bg-gray-50 sticky top-0 z-10", children: _jsxs("tr", { className: "border-b", children: [_jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-48", children: "Account" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600", children: "Description" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "VAT" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-24", children: "VAT%" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-32", children: "Allocation" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-28", children: "Debit" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-28", children: "Credit" }), _jsx("th", { className: "w-8" })] }) }), _jsx("tbody", { children: viennit.map((v, i) => {
                                const valittuTili = tilit.find((t) => t.numero === v.tili);
                                return (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsx("td", { className: "px-2 py-1", children: _jsxs("div", { className: "flex flex-col", children: [_jsxs("select", { value: v.tili || "", onChange: (e) => handleMuutos(i, {
                                                            tili: parseInt(e.target.value, 10) || 0,
                                                        }), className: "w-full text-sm border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent", children: [_jsx("option", { value: "", children: "\u2014 Account \u2014" }), tilit.map((t) => (_jsxs("option", { value: t.numero, children: [t.numero, " ", tilinNimi(t.json)] }, t.numero)))] }), valittuTili && (_jsx("span", { className: "text-xs text-gray-400 px-1 truncate", children: tilinNimi(valittuTili.json) }))] }) }), _jsx("td", { className: "px-1 py-1", children: _jsx("input", { type: "text", value: v.selite ?? "", onChange: (e) => handleMuutos(i, { selite: e.target.value }), className: "w-full text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded", placeholder: "Description" }) }), _jsx("td", { className: "px-1 py-1", children: _jsx("select", { value: v.alvkoodi ?? 0, onChange: (e) => handleMuutos(i, {
                                                    alvkoodi: parseInt(e.target.value, 10),
                                                }), className: "w-full text-xs border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent", children: ALV_VAIHTOEHDOT.map((a) => (_jsx("option", { value: a.koodi, children: a.selite }, a.koodi))) }) }), _jsx("td", { className: "px-1 py-1", children: _jsx("input", { type: "number", step: "0.1", min: "0", max: "100", value: v.alvprosentti ?? "", onChange: (e) => handleMuutos(i, {
                                                    alvprosentti: e.target.value
                                                        ? parseFloat(e.target.value)
                                                        : undefined,
                                                }), disabled: !v.alvkoodi, className: "w-full text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded disabled:opacity-30", placeholder: "%" }) }), _jsx("td", { className: "px-1 py-1", children: _jsxs("select", { value: v.kohdennus ?? 0, onChange: (e) => handleMuutos(i, {
                                                    kohdennus: parseInt(e.target.value, 10),
                                                }), className: "w-full text-xs border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent", children: [_jsx("option", { value: 0, children: "General" }), kohdennukset
                                                        .filter((k) => k.id > 0)
                                                        .map((k) => (_jsx("option", { value: k.id, children: kohdennusNimi(k.json) }, k.id)))] }) }), _jsx("td", { className: "px-1 py-1", children: _jsx(EuroSyotto, { arvo: v.debet, onChange: (arvo) => handleMuutos(i, { debet: arvo, kredit: undefined }), placeholder: "Debit" }) }), _jsx("td", { className: "px-1 py-1", children: _jsx(EuroSyotto, { arvo: v.kredit, onChange: (arvo) => handleMuutos(i, { kredit: arvo, debet: undefined }), placeholder: "Credit" }) }), _jsx("td", { className: "px-1 py-1 text-center", children: _jsx("button", { onClick: () => handlePoista(i), className: "text-gray-300 hover:text-red-500 transition-colors", title: "Remove row", children: "\u2715" }) })] }, i));
                            }) })] }) }), _jsx("div", { className: "border-t px-3 py-2", children: _jsx("button", { onClick: handleLisaaRivi, className: "text-sm text-kitsas-600 hover:text-kitsas-700 hover:underline", children: "+ Add row" }) })] }));
}
