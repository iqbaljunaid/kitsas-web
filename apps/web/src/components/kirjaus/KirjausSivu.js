import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * KirjausSivu — kirjanpidon kirjauseditori
 *
 * Phase 2:
 * - Lataa olemassa olevan tositteen URL-parametrista (/kirjaus/:id)
 * - Tositteen tyyppi-valitsin
 * - LiitteetPaneeli tallennetun tositteen alle
 */
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useKirjausStore, onkoTasapainossa } from "../../stores/kirjausStore.js";
import { ViennitTaulukko } from "./ViennitTaulukko.js";
import { TositeOtsikko } from "./TositeOtsikko.js";
import { LiitteetPaneeli } from "./LiitteetPaneeli.js";
import { useTallennaTositeMutation } from "../../api/tositteet.js";
import { useTosite } from "../../api/tositteet.js";
import { TositeTila } from "@kitsas/domain";
const TYYPIT = [
    { arvo: 1, nimi: "Memo" },
    { arvo: 2, nimi: "Bank statement" },
    { arvo: 3, nimi: "Salary" },
    { arvo: 4, nimi: "VAT calculation" },
    { arvo: 5, nimi: "Bill of costs" },
    { arvo: 6, nimi: "Sales invoice" },
    { arvo: 7, nimi: "Purchase invoice" },
    { arvo: 8, nimi: "Transfer" },
    { arvo: 9, nimi: "Other" },
];
/** Lataa tosite id:n perusteella ja vie storeen */
function TositeLataus({ id }) {
    const { data: tositeData } = useTosite(id);
    const lataaTosite = useKirjausStore((s) => s.lataaTosite);
    const nykyinenId = useKirjausStore((s) => s.tosite?.id);
    useEffect(() => {
        if (tositeData && tositeData.id !== nykyinenId) {
            // Bigint serialization: viennit tulevat API:sta numereina
            const normalisoitu = {
                ...tositeData,
                viennit: tositeData.viennit?.map((v) => ({
                    ...v,
                    debet: v.debet != null ? BigInt(v.debet) : undefined,
                    kredit: v.kredit != null ? BigInt(v.kredit) : undefined,
                })),
            };
            lataaTosite(normalisoitu);
        }
    }, [tositeData, nykyinenId, lataaTosite]);
    return null;
}
export function KirjausSivu() {
    const { id } = useParams();
    const tositeId = id ? parseInt(id, 10) : undefined;
    const kirjausStore = useKirjausStore();
    const tallenna = useTallennaTositeMutation();
    const tasapainossa = onkoTasapainossa(kirjausStore);
    const handleTallenna = async () => {
        if (!kirjausStore.tosite)
            return;
        await tallenna.mutateAsync({
            ...kirjausStore.tosite,
            tila: TositeTila.KIRJANPIDOSSA,
        });
    };
    const handleUusi = () => {
        kirjausStore.nollaa();
    };
    const tallennettuId = kirjausStore.tosite?.id;
    return (_jsxs("div", { className: "flex flex-col h-full", children: [tositeId && _jsx(TositeLataus, { id: tositeId }), _jsxs("div", { className: "bg-white border-b px-4 py-3 flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("h2", { className: "text-lg font-semibold", children: "Journal entry" }), kirjausStore.tosite && (_jsx("select", { value: kirjausStore.tosite.tyyppi ?? 1, onChange: (e) => kirjausStore.paivitaKentta("tyyppi", parseInt(e.target.value, 10)), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: TYYPIT.map((t) => (_jsx("option", { value: t.arvo, children: t.nimi }, t.arvo))) }))] }), _jsxs("div", { className: "flex items-center gap-3", children: [_jsx("button", { onClick: handleUusi, className: "text-sm px-3 py-1.5 border rounded-lg hover:bg-gray-50", children: "New" }), _jsx("button", { onClick: () => void handleTallenna(), disabled: !tasapainossa ||
                                    !kirjausStore.muutettu ||
                                    tallenna.isPending, className: "text-sm px-4 py-1.5 bg-kitsas-600 text-white rounded-lg hover:bg-kitsas-700 disabled:opacity-40", children: tallenna.isPending ? "Saving..." : "Save" })] })] }), kirjausStore.tosite ? (_jsxs("div", { className: "flex-1 flex flex-col overflow-hidden", children: [_jsx(TositeOtsikko, {}), _jsx("div", { className: "flex-1 overflow-hidden border-t", children: _jsx(ViennitTaulukko, {}) }), _jsxs("div", { className: "bg-white border-t px-4 py-2 flex justify-end gap-8 text-sm font-mono", children: [_jsxs("span", { children: ["Debit:", " ", _jsxs("span", { className: "font-semibold", children: [(Number(kirjausStore.debetYht) / 100).toFixed(2), " \u20AC"] })] }), _jsxs("span", { children: ["Credit:", " ", _jsxs("span", { className: "font-semibold", children: [(Number(kirjausStore.kreditYht) / 100).toFixed(2), " \u20AC"] })] }), _jsx("span", { className: tasapainossa ? "tasapaino-ok" : "tasapaino-virhe", children: tasapainossa ? "✓ Balanced" : "✗ Not balanced" })] }), tallennettuId && _jsx(LiitteetPaneeli, { tositeId: tallennettuId })] })) : (_jsx("div", { className: "flex-1 flex items-center justify-center text-gray-400", children: _jsxs("div", { className: "text-center", children: [_jsx("p", { className: "text-lg", children: "No voucher open" }), _jsx("button", { onClick: handleUusi, className: "mt-4 text-kitsas-600 hover:underline", children: "Create new entry" })] }) }))] }));
}
