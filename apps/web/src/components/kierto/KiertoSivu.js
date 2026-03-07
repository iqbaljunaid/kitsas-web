import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
/**
 * KiertoSivu — tositteen hyväksyntäkierto (approval workflow)
 *
 * Phase 2: Listaa kierrossa olevat tositteet ja tarjoaa
 * hyväksyntä-/tarkistus-/hylkäystoiminnot.
 */
import { useNavigate } from "react-router-dom";
import { useTositteet, useMuutaTilaMutation } from "../../api/tositteet.js";
import { tositeTilaTeksti, TositeTila } from "@kitsas/domain";
import { CheckCircle, XCircle, Eye } from "lucide-react";
const KIERTO_TILAT = {
    [TositeTila.SAAPUNUT]: { label: "Received", color: "bg-blue-50 text-blue-700" },
    [TositeTila.TARKASTETTU]: { label: "Checked", color: "bg-yellow-50 text-yellow-700" },
    [TositeTila.HYVAKSYTTY]: { label: "Approved", color: "bg-green-50 text-green-700" },
    [TositeTila.HYLATTY]: { label: "Rejected", color: "bg-red-50 text-red-700" },
};
function TilaKortti({ otsikko, tositteet, }) {
    if (tositteet.length === 0)
        return null;
    return (_jsx("div", { className: "mb-1", children: _jsxs("h3", { className: "text-xs font-medium text-gray-500 uppercase tracking-wide px-3 py-1 bg-gray-50 border-b", children: [otsikko, " (", tositteet.length, ")"] }) }));
}
export function KiertoSivu() {
    const navigate = useNavigate();
    const muutaTila = useMuutaTilaMutation();
    const { data: saapuneet, isLoading: loadingSaapuneet } = useTositteet({
        saapuneet: "1",
    });
    const kierrossa = saapuneet ?? [];
    const grouped = {
        [TositeTila.SAAPUNUT]: kierrossa.filter((t) => t.tila === TositeTila.SAAPUNUT),
        [TositeTila.TARKASTETTU]: kierrossa.filter((t) => t.tila === TositeTila.TARKASTETTU),
        [TositeTila.HYVAKSYTTY]: kierrossa.filter((t) => t.tila === TositeTila.HYVAKSYTTY),
        [TositeTila.HYLATTY]: kierrossa.filter((t) => t.tila === TositeTila.HYLATTY),
    };
    const handleTila = (id, tila) => {
        muutaTila.mutate({ id, tila });
    };
    if (loadingSaapuneet) {
        return (_jsxs("div", { className: "p-6", children: [_jsx("h2", { className: "text-xl font-semibold mb-4", children: "Workflow" }), _jsx("p", { className: "text-gray-400 text-sm", children: "Loading..." })] }));
    }
    if (kierrossa.length === 0) {
        return (_jsxs("div", { className: "p-6", children: [_jsx("h2", { className: "text-xl font-semibold mb-2", children: "Workflow" }), _jsx("p", { className: "text-gray-400 text-sm", children: "No vouchers in workflow." })] }));
    }
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "bg-white border-b px-4 py-3", children: [_jsx("h2", { className: "text-lg font-semibold", children: "Workflow" }), _jsxs("p", { className: "text-sm text-gray-500 mt-0.5", children: [kierrossa.length, " voucher", kierrossa.length !== 1 ? "s" : "", " in workflow"] })] }), _jsx("div", { className: "flex-1 overflow-auto", children: _jsxs("table", { className: "w-full text-sm border-collapse", children: [_jsx("thead", { className: "bg-gray-50 sticky top-0 z-10", children: _jsxs("tr", { className: "border-b", children: [_jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "Date" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600", children: "Heading" }), _jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 w-28", children: "Status" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-36", children: "Actions" })] }) }), _jsx("tbody", { children: [
                                TositeTila.SAAPUNUT,
                                TositeTila.TARKASTETTU,
                                TositeTila.HYVAKSYTTY,
                                TositeTila.HYLATTY,
                            ].map((tila) => {
                                const ryhmaTositteet = grouped[tila] ?? [];
                                if (ryhmaTositteet.length === 0)
                                    return null;
                                const tilaInfo = KIERTO_TILAT[tila];
                                return [
                                    _jsx("tr", { children: _jsxs("td", { colSpan: 4, className: "px-3 py-1.5 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-t", children: [tilaInfo?.label, " (", ryhmaTositteet.length, ")"] }) }, `header-${tila}`),
                                    ...ryhmaTositteet.map((t) => (_jsxs("tr", { className: "border-b hover:bg-gray-50", children: [_jsx("td", { className: "px-3 py-2 font-mono text-sm", children: t.pvm }), _jsx("td", { className: "px-3 py-2", children: _jsx("span", { className: "font-medium", children: t.otsikko ?? "—" }) }), _jsx("td", { className: "px-3 py-2", children: _jsx("span", { className: `text-xs px-1.5 py-0.5 rounded ${tilaInfo?.color ?? ""}`, children: tositeTilaTeksti(t.tila, "en") }) }), _jsx("td", { className: "px-3 py-2", children: _jsxs("div", { className: "flex items-center justify-end gap-1", children: [_jsx("button", { onClick: () => void navigate(`/kirjaus/${t.id}`), className: "p-1 text-gray-400 hover:text-kitsas-600 transition-colors", title: "Open in editor", children: _jsx(Eye, { className: "w-4 h-4" }) }), t.tila === TositeTila.SAAPUNUT && (_jsx("button", { onClick: () => t.id && handleTila(t.id, TositeTila.TARKASTETTU), disabled: muutaTila.isPending, className: "p-1 text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40", title: "Mark as checked", children: _jsx(Eye, { className: "w-4 h-4" }) })), (t.tila === TositeTila.SAAPUNUT ||
                                                            t.tila === TositeTila.TARKASTETTU) && (_jsx("button", { onClick: () => t.id && handleTila(t.id, TositeTila.HYVAKSYTTY), disabled: muutaTila.isPending, className: "p-1 text-gray-400 hover:text-green-600 transition-colors disabled:opacity-40", title: "Approve", children: _jsx(CheckCircle, { className: "w-4 h-4" }) })), t.tila !== TositeTila.HYLATTY && (_jsx("button", { onClick: () => t.id && handleTila(t.id, TositeTila.HYLATTY), disabled: muutaTila.isPending, className: "p-1 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-40", title: "Reject", children: _jsx(XCircle, { className: "w-4 h-4" }) }))] }) })] }, t.id))),
                                ];
                            }) })] }) })] }));
}
