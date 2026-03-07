import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * LaskuLomake — myyntilaskun luonti- ja muokkauslomake
 *
 * Kentät: asiakas, laskupvm, erapvm, viite, otsikko, laskurivit
 * Toiminnot: tallenna luonnos, merkitse valmiiksi, tallenna ja lähetä
 */
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm, useFieldArray } from "react-hook-form";
import { Plus, Trash2, ChevronLeft, Download, FileText } from "lucide-react";
import { useMyyntilasku, useUusiLaskuMutation, usePaivitaLaskuMutation, useLahetaLaskuMutation, finvoiceUrl, laskuPdfUrl, } from "../../api/laskutus.js";
import { TositeTila } from "@kitsas/domain";
import { useAuthStore } from "../../stores/authStore.js";
import { api } from "../../api/client.js";
const ALV_VAIHTOEHDOT = [0, 10, 14, 24, 25.5];
function today() {
    return new Date().toISOString().slice(0, 10);
}
function dueDate(days = 14) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}
function laskeYhteensa(rivit) {
    let netto = 0;
    let alv = 0;
    for (const r of rivit) {
        const kpl = parseFloat(r.myyntikpl) || 0;
        const hinta = parseFloat(r.ahinta) || 0;
        const alvp = parseFloat(r.alvprosentti) || 0;
        const rNetto = kpl * hinta;
        netto += rNetto;
        alv += rNetto * (alvp / 100);
    }
    return { netto, alv, brutto: netto + alv };
}
export function LaskuLomake() {
    const { id: idParam } = useParams();
    const id = idParam ? parseInt(idParam, 10) : undefined;
    const navigate = useNavigate();
    const bookId = useAuthStore((s) => s.bookId) ?? "";
    const { data: olemassa, isLoading } = useMyyntilasku(id);
    const uusiMutation = useUusiLaskuMutation();
    const paivitaMutation = usePaivitaLaskuMutation();
    const lahetaMutation = useLahetaLaskuMutation();
    const [kumppaniHaku, setKumppaniHaku] = useState("");
    const [kumppaniTulokset, setKumppaniTulokset] = useState([]);
    const [showKumppani, setShowKumppani] = useState(false);
    const { register, control, handleSubmit, watch, setValue, reset } = useForm({
        defaultValues: {
            laskupvm: today(),
            erapvm: dueDate(14),
            otsikko: "",
            viite: "",
            kumppaniId: "",
            kumppaniNimi: "",
            rivit: [{ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" }],
        },
    });
    const { fields, append, remove } = useFieldArray({ control, name: "rivit" });
    // Load existing invoice into form
    useEffect(() => {
        if (olemassa) {
            reset({
                laskupvm: olemassa.laskupvm ?? olemassa.pvm ?? today(),
                erapvm: olemassa.erapvm ?? dueDate(14),
                otsikko: olemassa.otsikko ?? "",
                viite: olemassa.viite ?? "",
                kumppaniId: olemassa.kumppani ? String(olemassa.kumppani) : "",
                kumppaniNimi: "",
                rivit: olemassa.rivit?.length
                    ? olemassa.rivit.map((r) => ({
                        selite: r.selite ?? "",
                        myyntikpl: String(r.myyntikpl ?? 1),
                        ahinta: String(r.ahinta ?? 0),
                        alvprosentti: String(r.alvprosentti ?? 24),
                    }))
                    : [{ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" }],
            });
        }
    }, [olemassa, reset]);
    // Customer search
    useEffect(() => {
        if (kumppaniHaku.length < 2) {
            setKumppaniTulokset([]);
            return;
        }
        const timer = setTimeout(async () => {
            try {
                const data = await api.get(api.kirjanpitoPolku(`/kumppanit?haku=${encodeURIComponent(kumppaniHaku)}`));
                setKumppaniTulokset(data);
                setShowKumppani(true);
            }
            catch {
                setKumppaniTulokset([]);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [kumppaniHaku]);
    const rivitWatched = watch("rivit");
    const yhteensa = laskeYhteensa(rivitWatched);
    const muodostaDatan = (data, tila) => ({
        laskupvm: data.laskupvm,
        pvm: data.laskupvm,
        erapvm: data.erapvm,
        otsikko: data.otsikko || undefined,
        viite: data.viite || undefined,
        kumppani: data.kumppaniId ? parseInt(data.kumppaniId, 10) : undefined,
        tila,
        rivit: data.rivit.map((r, i) => ({
            rivi: i + 1,
            selite: r.selite,
            myyntikpl: parseFloat(r.myyntikpl) || 1,
            ahinta: parseFloat(r.ahinta) || 0,
            alvprosentti: parseFloat(r.alvprosentti) || 0,
        })),
    });
    const handleTallenna = handleSubmit(async (data) => {
        const lasku = muodostaDatan(data, TositeTila.VALMISLASKU);
        if (id) {
            await paivitaMutation.mutateAsync({ id, lasku });
            void navigate("/laskutus");
        }
        else {
            const tulos = await uusiMutation.mutateAsync(lasku);
            void navigate(`/laskutus/${tulos.id}`);
        }
    });
    const handleLuonnos = handleSubmit(async (data) => {
        const lasku = muodostaDatan(data, TositeTila.LUONNOS);
        if (id) {
            await paivitaMutation.mutateAsync({ id, lasku });
        }
        else {
            const tulos = await uusiMutation.mutateAsync(lasku);
            void navigate(`/laskutus/${tulos.id}`);
        }
    });
    const handleLaheta = handleSubmit(async (data) => {
        if (!id) {
            // Save first
            const lasku = muodostaDatan(data, TositeTila.VALMISLASKU);
            const tulos = await uusiMutation.mutateAsync(lasku);
            const email = window.prompt("Recipient email address:");
            if (email !== null) {
                await lahetaMutation.mutateAsync({ id: tulos.id, email: email || undefined });
            }
            void navigate(`/laskutus/${tulos.id}`);
        }
        else {
            const email = window.prompt("Recipient email address:");
            if (email !== null) {
                await lahetaMutation.mutateAsync({ id, email: email || undefined });
                void navigate("/laskutus");
            }
        }
    });
    const isPending = uusiMutation.isPending || paivitaMutation.isPending || lahetaMutation.isPending;
    const virhe = uusiMutation.error?.message ??
        paivitaMutation.error?.message ??
        lahetaMutation.error?.message;
    if (isLoading) {
        return (_jsx("div", { className: "p-6", children: _jsx("p", { className: "text-gray-400 text-sm", children: "Loading..." }) }));
    }
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "bg-white border-b px-4 py-3 flex items-center gap-3", children: [_jsx("button", { onClick: () => void navigate("/laskutus"), className: "text-gray-400 hover:text-gray-600", children: _jsx(ChevronLeft, { className: "w-5 h-5" }) }), _jsx("h2", { className: "text-lg font-semibold flex-1", children: id
                            ? `Invoice ${olemassa?.sarja ?? "MY"}${olemassa?.tunniste ?? ""}`
                            : "New invoice" }), id && (_jsxs("div", { className: "flex items-center gap-3", children: [_jsxs("a", { href: laskuPdfUrl(bookId, id), download: true, className: "flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 transition-colors", children: [_jsx(FileText, { className: "w-4 h-4" }), "PDF"] }), _jsxs("a", { href: finvoiceUrl(bookId, id), download: true, className: "flex items-center gap-1.5 text-sm text-gray-500 hover:text-kitsas-600 transition-colors", children: [_jsx(Download, { className: "w-4 h-4" }), "FinVoice XML"] })] }))] }), _jsx("div", { className: "flex-1 overflow-auto p-4", children: _jsxs("div", { className: "max-w-3xl mx-auto space-y-5", children: [_jsxs("div", { className: "bg-white border rounded-lg p-4 grid grid-cols-2 gap-4", children: [_jsxs("div", { className: "col-span-2 relative", children: [_jsx("label", { className: "block text-xs font-medium text-gray-600 mb-1", children: "Customer" }), _jsx("input", { type: "text", value: kumppaniHaku || watch("kumppaniNimi"), onChange: (e) => setKumppaniHaku(e.target.value), placeholder: "Search customer...", className: "w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" }), showKumppani && kumppaniTulokset.length > 0 && (_jsx("div", { className: "absolute z-20 left-0 right-0 top-full bg-white border rounded shadow-md mt-0.5 max-h-40 overflow-auto", children: kumppaniTulokset.map((k) => (_jsxs("button", { type: "button", onClick: () => {
                                                    setValue("kumppaniId", String(k.id));
                                                    setValue("kumppaniNimi", k.nimi);
                                                    setKumppaniHaku(k.nimi);
                                                    setShowKumppani(false);
                                                }, className: "w-full text-left px-3 py-2 text-sm hover:bg-gray-50", children: [k.nimi, k.alvtunnus && (_jsx("span", { className: "ml-2 text-xs text-gray-400", children: k.alvtunnus }))] }, k.id))) })), _jsx("input", { type: "hidden", ...register("kumppaniId") })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-medium text-gray-600 mb-1", children: "Invoice date" }), _jsx("input", { type: "date", ...register("laskupvm"), className: "w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-medium text-gray-600 mb-1", children: "Due date" }), _jsx("input", { type: "date", ...register("erapvm"), className: "w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-medium text-gray-600 mb-1", children: "Reference number" }), _jsx("input", { type: "text", ...register("viite"), placeholder: "Auto-generated", className: "w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-medium text-gray-600 mb-1", children: "Description" }), _jsx("input", { type: "text", ...register("otsikko"), placeholder: "Invoice heading", className: "w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] })] }), _jsxs("div", { className: "bg-white border rounded-lg overflow-hidden", children: [_jsxs("div", { className: "px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between", children: [_jsx("span", { className: "text-sm font-medium text-gray-700", children: "Invoice lines" }), _jsxs("button", { type: "button", onClick: () => append({ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" }), className: "flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700", children: [_jsx(Plus, { className: "w-3.5 h-3.5" }), "Add row"] })] }), _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "bg-gray-50 border-b", children: _jsxs("tr", { children: [_jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600", children: "Description" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-20", children: "Qty" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-28", children: "Unit price \u20AC" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-20", children: "VAT %" }), _jsx("th", { className: "text-right px-3 py-2 font-medium text-gray-600 w-24", children: "Total \u20AC" }), _jsx("th", { className: "w-8" })] }) }), _jsx("tbody", { children: fields.map((field, idx) => {
                                                const r = rivitWatched[idx];
                                                const kpl = parseFloat(r?.myyntikpl ?? "1") || 0;
                                                const hinta = parseFloat(r?.ahinta ?? "0") || 0;
                                                const alvp = parseFloat(r?.alvprosentti ?? "0") || 0;
                                                const total = kpl * hinta * (1 + alvp / 100);
                                                return (_jsxs("tr", { className: "border-b", children: [_jsx("td", { className: "px-2 py-1.5", children: _jsx("input", { ...register(`rivit.${idx}.selite`), placeholder: "Description", className: "w-full text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" }) }), _jsx("td", { className: "px-2 py-1.5", children: _jsx("input", { ...register(`rivit.${idx}.myyntikpl`), type: "number", step: "0.01", min: "0", className: "w-full text-sm border rounded px-2 py-1 text-right focus:outline-none focus:ring-1 focus:ring-kitsas-500" }) }), _jsx("td", { className: "px-2 py-1.5", children: _jsx("input", { ...register(`rivit.${idx}.ahinta`), type: "number", step: "0.01", min: "0", className: "w-full text-sm border rounded px-2 py-1 text-right focus:outline-none focus:ring-1 focus:ring-kitsas-500" }) }), _jsx("td", { className: "px-2 py-1.5", children: _jsx("select", { ...register(`rivit.${idx}.alvprosentti`), className: "w-full text-sm border rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: ALV_VAIHTOEHDOT.map((v) => (_jsxs("option", { value: v, children: [v, "%"] }, v))) }) }), _jsx("td", { className: "px-3 py-1.5 text-right font-mono text-sm", children: total.toFixed(2) }), _jsx("td", { className: "px-2 py-1.5", children: _jsx("button", { type: "button", onClick: () => remove(idx), disabled: fields.length === 1, className: "text-gray-300 hover:text-red-500 disabled:opacity-20 transition-colors", children: _jsx(Trash2, { className: "w-4 h-4" }) }) })] }, field.id));
                                            }) }), _jsxs("tfoot", { className: "bg-gray-50 border-t", children: [_jsxs("tr", { children: [_jsx("td", { colSpan: 4, className: "px-3 py-2 text-right text-sm text-gray-500", children: "Subtotal (excl. VAT)" }), _jsxs("td", { className: "px-3 py-2 text-right font-mono text-sm", children: [yhteensa.netto.toFixed(2), " \u20AC"] }), _jsx("td", {})] }), _jsxs("tr", { children: [_jsx("td", { colSpan: 4, className: "px-3 py-2 text-right text-sm text-gray-500", children: "VAT" }), _jsxs("td", { className: "px-3 py-2 text-right font-mono text-sm", children: [yhteensa.alv.toFixed(2), " \u20AC"] }), _jsx("td", {})] }), _jsxs("tr", { children: [_jsx("td", { colSpan: 4, className: "px-3 py-2 text-right text-sm font-semibold text-gray-700", children: "Total (incl. VAT)" }), _jsxs("td", { className: "px-3 py-2 text-right font-mono font-semibold", children: [yhteensa.brutto.toFixed(2), " \u20AC"] }), _jsx("td", {})] })] })] })] }), virhe && (_jsx("p", { className: "text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2", children: virhe })), _jsxs("div", { className: "flex items-center justify-end gap-2 pb-4", children: [_jsx("button", { type: "button", onClick: () => void handleLuonnos(), disabled: isPending, className: "px-4 py-2 text-sm border rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors", children: "Save as draft" }), _jsx("button", { type: "button", onClick: () => void handleLaheta(), disabled: isPending, className: "px-4 py-2 text-sm border border-green-600 text-green-700 rounded hover:bg-green-50 disabled:opacity-50 transition-colors", children: "Save & send" }), _jsx("button", { type: "button", onClick: () => void handleTallenna(), disabled: isPending, className: "px-4 py-2 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors", children: isPending ? "Saving..." : "Save invoice" })] })] }) })] }));
}
