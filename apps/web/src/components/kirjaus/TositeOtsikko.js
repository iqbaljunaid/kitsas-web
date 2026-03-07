import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * TositeOtsikko — tositteen otsikkokenttien lomake
 */
import { useKirjausStore } from "../../stores/kirjausStore.js";
export function TositeOtsikko() {
    const { tosite, paivitaKentta } = useKirjausStore();
    if (!tosite)
        return null;
    return (_jsxs("div", { className: "bg-white px-4 py-3 grid grid-cols-4 gap-4 border-b", children: [_jsxs("div", { children: [_jsx("label", { className: "block text-xs text-gray-500 mb-1", children: "Date" }), _jsx("input", { type: "date", value: tosite.pvm, onChange: (e) => paivitaKentta("pvm", e.target.value), className: "w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { className: "col-span-2", children: [_jsx("label", { className: "block text-xs text-gray-500 mb-1", children: "Heading" }), _jsx("input", { type: "text", value: tosite.otsikko ?? "", onChange: (e) => paivitaKentta("otsikko", e.target.value), placeholder: "Voucher heading", className: "w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs text-gray-500 mb-1", children: "Series" }), _jsx("input", { type: "text", value: tosite.sarja ?? "", onChange: (e) => paivitaKentta("sarja", e.target.value), placeholder: "e.g. A", maxLength: 10, className: "w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] })] }));
}
