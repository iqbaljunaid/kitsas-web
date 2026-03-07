import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * KitsasTuontiPaneeli — .kitsas SQLite-tiedoston tuonti PostgreSQL-kirjanpitoon
 */
import { useRef, useState } from "react";
import { Upload, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { api } from "../../api/client.js";
const TAULURIVIT = [
    { avain: "tosite", label: "Vouchers" },
    { avain: "vienti", label: "Journal lines" },
    { avain: "liite", label: "Attachments" },
    { avain: "tili", label: "Accounts" },
    { avain: "tilikausi", label: "Fiscal years" },
    { avain: "kumppani", label: "Partners" },
    { avain: "kohdennus", label: "Cost centers" },
    { avain: "ryhma", label: "Groups" },
    { avain: "tuote", label: "Products" },
    { avain: "asetus", label: "Settings" },
    { avain: "budjetti", label: "Budget rows" },
    { avain: "vakioviite", label: "Standing references" },
    { avain: "alvIlmoitus", label: "VAT declarations" },
];
export function KitsasTuontiPaneeli() {
    const [tila, setTila] = useState("odottaa");
    const [tilasto, setTilasto] = useState(null);
    const [virheViesti, setVirheViesti] = useState(null);
    const inputRef = useRef(null);
    const kasittele = async (tiedosto) => {
        setTila("ladataan");
        setVirheViesti(null);
        const formData = new FormData();
        formData.append("file", tiedosto);
        try {
            const vastaus = await api.uploadFile(api.kirjanpitoPolku("/tuonti/kitsas"), formData);
            setTilasto(vastaus.tilasto);
            setTila("valmis");
        }
        catch (err) {
            setVirheViesti(err instanceof Error ? err.message : "Import failed");
            setTila("virhe");
        }
    };
    const handleFileChange = (e) => {
        const f = e.target.files?.[0];
        if (f)
            void kasittele(f);
        // reset input so same file can be re-selected
        e.target.value = "";
    };
    const handleDrop = (e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f)
            void kasittele(f);
    };
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700", children: [_jsx("strong", { children: "Warning:" }), " Only import into an ", _jsx("em", { children: "empty" }), " ledger. All existing vouchers, accounts and settings will be overwritten. This action cannot be undone."] }), tila === "odottaa" || tila === "virhe" ? (_jsxs(_Fragment, { children: [_jsxs("div", { onDragOver: (e) => e.preventDefault(), onDrop: handleDrop, className: "border-2 border-dashed border-gray-300 rounded-lg p-10 flex flex-col items-center gap-3 text-gray-500 hover:border-kitsas-400 hover:bg-kitsas-50/30 transition-colors cursor-pointer", onClick: () => inputRef.current?.click(), children: [_jsx(Upload, { className: "w-8 h-8 text-gray-400" }), _jsxs("p", { className: "text-sm font-medium", children: ["Drop a ", _jsx("code", { children: ".kitsas" }), " file here, or click to browse"] }), _jsx("p", { className: "text-xs text-gray-400", children: "Kitsas SQLite ledger file" })] }), _jsx("input", { ref: inputRef, type: "file", accept: ".kitsas", className: "hidden", onChange: handleFileChange }), tila === "virhe" && virheViesti && (_jsxs("div", { className: "flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700", children: [_jsx(AlertCircle, { className: "w-4 h-4 mt-0.5 flex-shrink-0" }), _jsx("span", { children: virheViesti })] }))] })) : null, tila === "ladataan" && (_jsxs("div", { className: "flex flex-col items-center gap-3 py-12 text-gray-500", children: [_jsx(Loader2, { className: "w-8 h-8 animate-spin text-kitsas-500" }), _jsx("p", { className: "text-sm font-medium", children: "Importing \u2014 this may take a moment\u2026" }), _jsx("p", { className: "text-xs text-gray-400", children: "Uploading attachments to S3 and migrating data to PostgreSQL" })] })), tila === "valmis" && tilasto && (_jsxs("div", { className: "space-y-3", children: [_jsxs("div", { className: "flex items-center gap-2 text-green-700", children: [_jsx(CheckCircle, { className: "w-5 h-5" }), _jsx("span", { className: "font-medium text-sm", children: "Import successful" })] }), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsx("div", { className: "px-4 py-2.5 bg-gray-50 border-b", children: _jsx("span", { className: "text-sm font-medium text-gray-700", children: "Imported rows" }) }), _jsx("table", { className: "w-full text-sm", children: _jsxs("tbody", { children: [TAULURIVIT.map(({ avain, label }) => {
                                            const n = tilasto[avain];
                                            if (n === 0)
                                                return null;
                                            return (_jsxs("tr", { className: "border-b last:border-0 hover:bg-gray-50", children: [_jsx("td", { className: "px-4 py-1.5 text-gray-600", children: label }), _jsx("td", { className: "px-4 py-1.5 text-right font-mono font-medium text-gray-800", children: n.toLocaleString() })] }, avain));
                                        }), tilasto.liiteVirhe > 0 && (_jsxs("tr", { className: "border-b last:border-0 bg-amber-50", children: [_jsx("td", { className: "px-4 py-1.5 text-amber-700", children: "Attachment upload failures" }), _jsx("td", { className: "px-4 py-1.5 text-right font-mono font-medium text-amber-700", children: tilasto.liiteVirhe.toLocaleString() })] }))] }) })] }), _jsxs("p", { className: "text-xs text-gray-500", children: ["Navigate to ", _jsx("strong", { children: "Browse" }), " to see the imported vouchers."] })] }))] }));
}
