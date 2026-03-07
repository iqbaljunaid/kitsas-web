import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * MaaritySivu — kirjanpidon asetukset
 *
 * Välilehdet:
 *   Yritystiedot — yrityksen nimi, Y-tunnus, osoite, ALV-tunnus
 *   Tilikartta   — tililuettelo (näytä / muokkaa)
 *   Tilikaudet   — tilikausien hallinta + uusi tilikausi
 *   Tilinpäätös  — tilikauden lukitseminen + tilinpäätösvelho
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Save, Plus, Lock, Unlock, ChevronDown, ChevronRight, X } from "lucide-react";
import { KitsasTuontiPaneeli } from "./KitsasTuontiPaneeli.js";
import { useAsetukset, useTallennaAsetusMutation, useTilikartta, useTilikausiLista, useLisaaTilikausiMutation, useTilinpaatokset, useLukitseTilikausiMutation, useAvaaTilikausiMutation, useTilinpaatosLaskelma, useSuljeTilitMutation, } from "../../api/maaritys.js";
/** Muotoile senttimäärä euroiksi suomalaisella lokaalilla */
function formatoiSumma(sentit) {
    return new Intl.NumberFormat("fi-FI", {
        style: "currency",
        currency: "EUR",
    }).format(sentit / 100);
}
export function MaaritySivu() {
    const [valilehti, setValilehti] = useState("yritys");
    const tabs = [
        { id: "yritys", label: "Company info" },
        { id: "tilikartta", label: "Chart of accounts" },
        { id: "tilikaudet", label: "Fiscal years" },
        { id: "tilinpaatos", label: "Financial closing" },
        { id: "tuonti", label: "Import .kitsas" },
    ];
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsx("div", { className: "bg-white border-b px-4 py-3", children: _jsx("h2", { className: "text-lg font-semibold", children: "Settings" }) }), _jsx("div", { className: "bg-white border-b", children: _jsx("div", { className: "flex px-4", children: tabs.map((tab) => (_jsx("button", { onClick: () => setValilehti(tab.id), className: `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${valilehti === tab.id
                            ? "border-kitsas-600 text-kitsas-700"
                            : "border-transparent text-gray-500 hover:text-gray-700"}`, children: tab.label }, tab.id))) }) }), _jsx("div", { className: "flex-1 overflow-auto p-4", children: _jsxs("div", { className: "max-w-2xl mx-auto", children: [valilehti === "yritys" && _jsx(YritystiedotTab, {}), valilehti === "tilikartta" && _jsx(TilikarttaTab, {}), valilehti === "tilikaudet" && _jsx(TilikausiTab, {}), valilehti === "tilinpaatos" && _jsx(TilinpaatosTab, {}), valilehti === "tuonti" && _jsx(KitsasTuontiPaneeli, {})] }) })] }));
}
// ---------------------------------------------------------------------------
// Yritystiedot-välilehti
// ---------------------------------------------------------------------------
const YRITYS_ASETUKSET = [
    { avain: "nimi", label: "Company name", placeholder: "Yritys Oy" },
    { avain: "ytunnus", label: "Business ID (Y-tunnus)", placeholder: "1234567-8" },
    { avain: "alvtunnus", label: "VAT number", placeholder: "FI12345678" },
    { avain: "osoite", label: "Street address" },
    { avain: "postinumero", label: "Post code", placeholder: "00100" },
    { avain: "kaupunki", label: "City", placeholder: "Helsinki" },
    { avain: "maa", label: "Country", placeholder: "FI" },
    { avain: "puhelin", label: "Phone" },
    { avain: "email", label: "Email" },
    { avain: "www", label: "Website" },
    { avain: "iban", label: "Bank account (IBAN)", placeholder: "FI12 3456 7890 1234 56" },
    { avain: "bic", label: "BIC/SWIFT" },
    { avain: "laskuviesti", label: "Invoice message" },
    { avain: "maksuaika", label: "Payment terms (days)", placeholder: "14" },
];
function YritystiedotTab() {
    const { data: asetukset, isLoading } = useAsetukset();
    const tallennaMutation = useTallennaAsetusMutation();
    const [muokattu, setMuokattu] = useState({});
    const [viesti, setViesti] = useState(null);
    const arvo = (avain) => muokattu[avain] ?? asetukset?.[avain] ?? "";
    const handleMuutos = (avain, uusiArvo) => {
        setMuokattu((prev) => ({ ...prev, [avain]: uusiArvo }));
        setViesti(null);
    };
    const handleTallenna = async () => {
        for (const [avain, arvoStr] of Object.entries(muokattu)) {
            await tallennaMutation.mutateAsync({ avain, arvo: arvoStr });
        }
        setMuokattu({});
        setViesti("Settings saved.");
    };
    if (isLoading) {
        return _jsx("p", { className: "text-gray-400 text-sm", children: "Loading..." });
    }
    return (_jsx("div", { className: "space-y-4", children: _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "Company information" }) }), _jsx("div", { className: "p-4 grid gap-3", children: YRITYS_ASETUKSET.map(({ avain, label, placeholder }) => (_jsxs("div", { className: "grid grid-cols-3 items-center gap-3", children: [_jsx("label", { className: "text-sm text-gray-600", children: label }), _jsx("input", { type: "text", value: arvo(avain), placeholder: placeholder, onChange: (e) => handleMuutos(avain, e.target.value), className: "col-span-2 text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }, avain))) }), _jsxs("div", { className: "px-4 py-3 border-t flex items-center justify-between", children: [viesti && (_jsx("span", { className: "text-sm text-green-600", children: viesti })), _jsx("div", { className: "ml-auto", children: _jsxs("button", { onClick: () => void handleTallenna(), disabled: tallennaMutation.isPending || Object.keys(muokattu).length === 0, className: "flex items-center gap-1.5 px-3 py-1.5 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors", children: [_jsx(Save, { className: "w-4 h-4" }), "Save"] }) })] })] }) }));
}
// ---------------------------------------------------------------------------
// Tilikartta-välilehti
// ---------------------------------------------------------------------------
function TilikarttaTab() {
    const { data, isLoading } = useTilikartta();
    const [auki, setAuki] = useState(new Set());
    const toggleAuki = (numero) => {
        setAuki((prev) => {
            const uusi = new Set(prev);
            if (uusi.has(numero))
                uusi.delete(numero);
            else
                uusi.add(numero);
            return uusi;
        });
    };
    if (isLoading) {
        return _jsx("p", { className: "text-gray-400 text-sm", children: "Loading..." });
    }
    const tilit = data?.tilit ?? [];
    return (_jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsxs("div", { className: "px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between", children: [_jsx("span", { className: "text-sm font-medium text-gray-700", children: "Chart of accounts" }), _jsxs("span", { className: "text-xs text-gray-400", children: [tilit.length, " accounts"] })] }), _jsx("div", { className: "overflow-auto max-h-[600px]", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b sticky top-0", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600 w-20", children: "Number" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Name" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600 w-20", children: "Type" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600 w-28", children: "IBAN" })] }) }), _jsx("tbody", { children: tilit.map((t) => {
                                let nimi = "";
                                try {
                                    const parsed = t.json ? JSON.parse(t.json) : {};
                                    const nimiObj = parsed.nimi;
                                    if (typeof nimiObj === "string")
                                        nimi = nimiObj;
                                    else if (nimiObj)
                                        nimi = nimiObj.fi ?? nimiObj.en ?? "";
                                }
                                catch {
                                    // virheellinen JSON
                                }
                                const onAuki = auki.has(t.numero);
                                return (_jsxs("tr", { className: "border-b hover:bg-gray-50 cursor-pointer", onClick: () => toggleAuki(t.numero), children: [_jsx("td", { className: "px-4 py-1.5 font-mono text-gray-600", children: t.numero }), _jsxs("td", { className: "px-4 py-1.5", children: [_jsxs("span", { className: "flex items-center gap-1", children: [onAuki ? (_jsx(ChevronDown, { className: "w-3 h-3 text-gray-400 flex-shrink-0" })) : (_jsx(ChevronRight, { className: "w-3 h-3 text-gray-400 flex-shrink-0" })), nimi || _jsx("span", { className: "text-gray-400 italic", children: "\u2014" })] }), onAuki && t.json && (_jsx("pre", { className: "mt-1 text-xs text-gray-500 bg-gray-50 rounded px-2 py-1 ml-4", children: t.json }))] }), _jsx("td", { className: "px-4 py-1.5 text-gray-500 text-xs font-mono", children: t.tyyppi }), _jsx("td", { className: "px-4 py-1.5 text-gray-500 text-xs font-mono", children: t.iban ?? "" })] }, t.numero));
                            }) })] }) })] }));
}
// ---------------------------------------------------------------------------
// Tilikaudet-välilehti
// ---------------------------------------------------------------------------
function TilikausiTab() {
    const { data: kaudet, isLoading } = useTilikausiLista();
    const lisaaMutation = useLisaaTilikausiMutation();
    const [naytaLomake, setNaytaLomake] = useState(false);
    const [uusiAlkaa, setUusiAlkaa] = useState("");
    const [uusiLoppuu, setUusiLoppuu] = useState("");
    const [virhe, setVirhe] = useState(null);
    const handleLisaa = async () => {
        if (!uusiAlkaa || !uusiLoppuu) {
            setVirhe("Both dates are required.");
            return;
        }
        if (uusiAlkaa >= uusiLoppuu) {
            setVirhe("End date must be after start date.");
            return;
        }
        await lisaaMutation.mutateAsync({ alkaa: uusiAlkaa, loppuu: uusiLoppuu });
        setNaytaLomake(false);
        setUusiAlkaa("");
        setUusiLoppuu("");
        setVirhe(null);
    };
    return (_jsx("div", { className: "space-y-4", children: _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsxs("div", { className: "px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between", children: [_jsx("span", { className: "text-sm font-medium text-gray-700", children: "Fiscal years" }), _jsxs("button", { onClick: () => setNaytaLomake(!naytaLomake), className: "flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700", children: [_jsx(Plus, { className: "w-3.5 h-3.5" }), "New"] })] }), naytaLomake && (_jsxs("div", { className: "px-4 py-3 border-b bg-blue-50/50", children: [_jsxs("div", { className: "flex items-center gap-3 flex-wrap", children: [_jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "Start date" }), _jsx("input", { type: "date", value: uusiAlkaa, onChange: (e) => setUusiAlkaa(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "End date" }), _jsx("input", { type: "date", value: uusiLoppuu, onChange: (e) => setUusiLoppuu(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("button", { onClick: () => void handleLisaa(), disabled: lisaaMutation.isPending, className: "flex items-center gap-1.5 px-3 py-1.5 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors", children: [_jsx(Plus, { className: "w-3.5 h-3.5" }), "Add"] })] }), virhe && _jsx("p", { className: "text-xs text-red-500 mt-1", children: virhe })] })), isLoading && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "Loading..." })), !isLoading && kaudet?.length === 0 && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "No fiscal years defined." })), kaudet && kaudet.length > 0 && (_jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Start" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "End" })] }) }), _jsx("tbody", { children: kaudet.map((k) => (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsx("td", { className: "px-4 py-2 font-mono", children: k.alkaa }), _jsx("td", { className: "px-4 py-2 font-mono", children: k.loppuu })] }, k.alkaa))) })] }))] }) }));
}
// ---------------------------------------------------------------------------
// Tilinpäätös-välilehti
// ---------------------------------------------------------------------------
function TilinpaatosTab() {
    const { data: paatokset, isLoading } = useTilinpaatokset();
    const lukisteMutation = useLukitseTilikausiMutation();
    const avaaMutation = useAvaaTilikausiMutation();
    const [viesti, setViesti] = useState(null);
    const [wizardTilikausi, setWizardTilikausi] = useState(null);
    const handleLukitse = async (tilikausiAlkaa) => {
        if (!confirm(`Lock fiscal year ${tilikausiAlkaa}? Entries cannot be edited after locking.`))
            return;
        const tulos = await lukisteMutation.mutateAsync(tilikausiAlkaa);
        setViesti(tulos.viesti ?? "Locked");
    };
    const handleAvaa = async (tilikausiAlkaa) => {
        if (!confirm(`Unlock fiscal year ${tilikausiAlkaa}?`))
            return;
        const tulos = await avaaMutation.mutateAsync(tilikausiAlkaa);
        setViesti(tulos.viesti ?? "Unlocked");
    };
    return (_jsxs("div", { className: "space-y-4", children: [_jsx("div", { className: "bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700", children: "Locking a fiscal year prevents any further changes to its accounting entries. This is a reversible action (admin only)." }), viesti && (_jsx("div", { className: "bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700", children: viesti })), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "Financial closing" }) }), isLoading && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "Loading..." })), !isLoading && (!paatokset || paatokset.length === 0) && (_jsx("p", { className: "text-gray-400 text-sm px-4 py-3", children: "No fiscal years. Add a fiscal year in the Fiscal years tab." })), paatokset && paatokset.length > 0 && (_jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Period" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Status" }), _jsx("th", { className: "text-left px-4 py-2 font-medium text-gray-600", children: "Closed on" }), _jsx("th", { className: "text-right px-4 py-2 font-medium text-gray-600", children: "Action" })] }) }), _jsx("tbody", { children: paatokset.map((p) => (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsxs("td", { className: "px-4 py-2.5 font-mono text-sm", children: [p.alkaa, " \u2014 ", p.loppuu] }), _jsx("td", { className: "px-4 py-2.5", children: p.lukittu ? (_jsxs("span", { className: "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-red-50 text-red-700", children: [_jsx(Lock, { className: "w-3 h-3" }), "Locked"] })) : (_jsxs("span", { className: "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-green-50 text-green-700", children: [_jsx(Unlock, { className: "w-3 h-3" }), "Open"] })) }), _jsx("td", { className: "px-4 py-2.5 text-gray-500 text-xs", children: p.paatospvm ?? "—" }), _jsx("td", { className: "px-4 py-2.5 text-right", children: p.lukittu ? (_jsxs("button", { onClick: () => void handleAvaa(p.alkaa), disabled: avaaMutation.isPending, className: "inline-flex items-center gap-1 text-xs text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40", children: [_jsx(Unlock, { className: "w-3.5 h-3.5" }), "Unlock"] })) : (_jsxs("div", { className: "inline-flex items-center gap-3", children: [_jsxs("button", { onClick: () => void handleLukitse(p.alkaa), disabled: lukisteMutation.isPending, className: "inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40", children: [_jsx(Lock, { className: "w-3.5 h-3.5" }), "Lock"] }), _jsxs("button", { onClick: () => setWizardTilikausi(wizardTilikausi === p.alkaa ? null : p.alkaa), className: "inline-flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700 transition-colors font-medium", children: ["Close year", _jsx(ChevronRight, { className: "w-3.5 h-3.5" })] })] })) })] }, p.alkaa))) })] })), wizardTilikausi && (_jsx(TilinpaatosWizard, { tilikausi: wizardTilikausi, onClose: () => setWizardTilikausi(null) }))] })] }));
}
// ---------------------------------------------------------------------------
// Tilinpäätösvelho (wizard)
// ---------------------------------------------------------------------------
function TilinpaatosWizard({ tilikausi, onClose, }) {
    const navigate = useNavigate();
    const { data: laskelma, isLoading, error } = useTilinpaatosLaskelma(tilikausi);
    const suljeMutation = useSuljeTilitMutation();
    const [tositeId, setTositeId] = useState(null);
    const handleSulje = async () => {
        const tulos = await suljeMutation.mutateAsync(tilikausi);
        setTositeId(tulos.tositeId);
    };
    const otsikko = laskelma
        ? `Closing: ${laskelma.alkupvm} — ${laskelma.loppupvm}`
        : `Closing: ${tilikausi}`;
    return (_jsxs("div", { className: "border-t bg-slate-50", children: [_jsxs("div", { className: "flex items-center justify-between px-4 py-3 border-b bg-slate-100", children: [_jsx("span", { className: "text-sm font-medium text-gray-700", children: otsikko }), _jsx("button", { onClick: onClose, className: "text-gray-400 hover:text-gray-600 transition-colors", children: _jsx(X, { className: "w-4 h-4" }) })] }), _jsxs("div", { className: "px-4 py-4", children: [isLoading && (_jsx("p", { className: "text-sm text-gray-400", children: "Loading P/L summary..." })), error && (_jsx("p", { className: "text-sm text-red-500", children: "Error loading data. Please try again." })), laskelma && !tositeId && (_jsx(LaskelmaPanel, { laskelma: laskelma, onSulje: () => void handleSulje(), isPending: suljeMutation.isPending })), tositeId && (_jsxs("div", { className: "space-y-3", children: [_jsxs("p", { className: "text-sm text-green-700 font-medium", children: ["Closing voucher created (Voucher #", tositeId, ")"] }), _jsx("button", { onClick: () => navigate(`/kirjaus/${tositeId}`), className: "text-sm text-kitsas-600 hover:text-kitsas-700 underline transition-colors", children: "View voucher \u2192" }), _jsx("p", { className: "text-sm text-gray-500", children: "You can now lock this fiscal year if desired." })] }))] })] }));
}
function LaskelmaPanel({ laskelma, onSulje, isPending, }) {
    const tulosPositiivinen = laskelma.tulos >= 0;
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1", children: "Income" }), laskelma.tuotot.length === 0 ? (_jsx("p", { className: "text-xs text-gray-400 pl-2", children: "No income entries" })) : (_jsx("table", { className: "w-full text-sm", children: _jsxs("tbody", { children: [laskelma.tuotot.map((r) => (_jsxs("tr", { className: "border-b border-gray-100", children: [_jsx("td", { className: "py-0.5 font-mono text-gray-500 text-xs w-14", children: r.tili }), _jsx("td", { className: "py-0.5 text-gray-700", children: r.nimi || "—" }), _jsx("td", { className: "py-0.5 text-right font-mono text-gray-700", children: formatoiSumma(r.saldo) })] }, r.tili))), _jsxs("tr", { className: "font-medium", children: [_jsx("td", { colSpan: 2, className: "pt-1 text-xs text-gray-600", children: "Total income" }), _jsx("td", { className: "pt-1 text-right font-mono text-gray-800", children: formatoiSumma(laskelma.tuototYht) })] })] }) }))] }), _jsxs("div", { children: [_jsx("p", { className: "text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1", children: "Expenses" }), laskelma.kulut.length === 0 ? (_jsx("p", { className: "text-xs text-gray-400 pl-2", children: "No expense entries" })) : (_jsx("table", { className: "w-full text-sm", children: _jsxs("tbody", { children: [laskelma.kulut.map((r) => (_jsxs("tr", { className: "border-b border-gray-100", children: [_jsx("td", { className: "py-0.5 font-mono text-gray-500 text-xs w-14", children: r.tili }), _jsx("td", { className: "py-0.5 text-gray-700", children: r.nimi || "—" }), _jsx("td", { className: "py-0.5 text-right font-mono text-gray-700", children: formatoiSumma(r.saldo) })] }, r.tili))), _jsxs("tr", { className: "font-medium", children: [_jsx("td", { colSpan: 2, className: "pt-1 text-xs text-gray-600", children: "Total expenses" }), _jsx("td", { className: "pt-1 text-right font-mono text-gray-800", children: formatoiSumma(laskelma.kulutYht) })] })] }) }))] }), _jsxs("div", { className: "border-t pt-3", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsxs("span", { className: "text-sm font-semibold text-gray-700", children: ["Net result (", tulosPositiivinen ? "profit" : "loss", ")"] }), _jsx("span", { className: `font-mono font-semibold ${tulosPositiivinen ? "text-green-700" : "text-red-700"}`, children: formatoiSumma(Math.abs(laskelma.tulos)) })] }), _jsx("p", { className: "text-xs text-gray-500 mt-1", children: tulosPositiivinen
                            ? `→ Account 2251 kredit ${formatoiSumma(laskelma.tulos)}`
                            : `→ Account 2251 debet ${formatoiSumma(Math.abs(laskelma.tulos))}` })] }), !laskelma.voiSulkea && (_jsx("div", { className: "bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs text-amber-700", children: "This fiscal year is already closed or locked. Cannot generate another closing voucher." })), laskelma.tuotot.length === 0 && laskelma.kulut.length === 0 && (_jsx("div", { className: "bg-gray-50 border rounded px-3 py-2 text-xs text-gray-500", children: "No income or expense entries found for this period." })), _jsx("button", { onClick: onSulje, disabled: !laskelma.voiSulkea ||
                    isPending ||
                    (laskelma.tuotot.length === 0 && laskelma.kulut.length === 0), className: "flex items-center gap-1.5 px-4 py-2 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors", children: isPending ? "Generating..." : "Generate closing voucher" })] }));
}
