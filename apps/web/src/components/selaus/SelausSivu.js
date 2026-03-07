import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * SelausSivu — tositeselaus (voucher browser)
 *
 * Phase 2: TanStack Table + 4 välilehteä + suodattimet
 * Välilehdet: Accounted | Drafts | Received | All
 * Suodattimet: date range, voucher type
 * Klikkaus avaa tositteen kirjausnäkymässä
 */
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel, flexRender, } from "@tanstack/react-table";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useTositteet } from "../../api/tositteet.js";
import { tositeTilaTeksti } from "@kitsas/domain";
const TYYPIT = {
    1: "Memo",
    2: "Bank statement",
    3: "Salary",
    4: "VAT",
    5: "Bill",
    6: "Sales inv.",
    7: "Purchase inv.",
    8: "Transfer",
    9: "Other",
};
const VALILEHDET = [
    { avain: "kirjanpidossa", otsikko: "Accounted", params: {} },
    { avain: "luonnos", otsikko: "Drafts", params: { luonnos: "1" } },
    { avain: "saapuneet", otsikko: "Received", params: { saapuneet: "1" } },
    { avain: "kaikki", otsikko: "All", params: { kaikki: "1" } },
];
export function SelausSivu() {
    const navigate = useNavigate();
    const [aktiivinen, setAktiivinen] = useState("kirjanpidossa");
    const [alkupvm, setAlkupvm] = useState("");
    const [loppupvm, setLoppupvm] = useState("");
    const [tyyppi, setTyyppi] = useState("");
    const [sorting, setSorting] = useState([]);
    const valilehti = VALILEHDET.find((v) => v.avain === aktiivinen);
    const queryParams = {
        ...valilehti.params,
        ...(alkupvm && { alkupvm }),
        ...(loppupvm && { loppupvm }),
        ...(tyyppi && { tyyppi }),
    };
    const { data: tositteet, isLoading } = useTositteet(queryParams);
    const columns = useMemo(() => [
        {
            accessorKey: "pvm",
            header: "Date",
            cell: (ctx) => (_jsx("span", { className: "font-mono text-sm", children: ctx.getValue() })),
            size: 110,
        },
        {
            id: "tunniste",
            header: "ID",
            cell: (ctx) => {
                const row = ctx.row.original;
                return (_jsxs("span", { className: "font-mono text-sm text-gray-500", children: [row.sarja, row.tunniste] }));
            },
            size: 70,
        },
        {
            accessorKey: "tyyppi",
            header: "Type",
            cell: (ctx) => (_jsx("span", { className: "text-xs text-gray-500", children: TYYPIT[ctx.getValue()] ?? `#${ctx.getValue()}` })),
            size: 100,
        },
        {
            accessorKey: "otsikko",
            header: "Heading",
            cell: (ctx) => (_jsx("span", { className: "text-sm", children: ctx.getValue() ?? "—" })),
        },
        {
            accessorKey: "tila",
            header: "Status",
            cell: (ctx) => {
                const tila = ctx.getValue();
                const teksti = tositeTilaTeksti(tila, "en");
                const vari = tila >= 100
                    ? "text-green-700 bg-green-50"
                    : tila >= 50
                        ? "text-yellow-700 bg-yellow-50"
                        : "text-blue-700 bg-blue-50";
                return (_jsx("span", { className: `text-xs px-1.5 py-0.5 rounded ${vari}`, children: teksti }));
            },
            size: 110,
        },
    ], []);
    const table = useReactTable({
        data: tositteet ?? [],
        columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 25 } },
    });
    const handleRiviKlikkaus = (tosite) => {
        if (tosite.id) {
            void navigate(`/kirjaus/${tosite.id}`);
        }
    };
    const handleValiTabVaihto = (avain) => {
        setAktiivinen(avain);
    };
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "bg-white border-b px-4 py-3", children: [_jsx("div", { className: "flex items-center justify-between mb-3", children: _jsx("h2", { className: "text-lg font-semibold", children: "Browse" }) }), _jsxs("div", { className: "flex items-center gap-3 flex-wrap", children: [_jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "From" }), _jsx("input", { type: "date", value: alkupvm, onChange: (e) => setAlkupvm(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "To" }), _jsx("input", { type: "date", value: loppupvm, onChange: (e) => setLoppupvm(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500" })] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("label", { className: "text-xs text-gray-500", children: "Type" }), _jsxs("select", { value: tyyppi, onChange: (e) => setTyyppi(e.target.value), className: "text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500", children: [_jsx("option", { value: "", children: "All types" }), Object.entries(TYYPIT).map(([k, v]) => (_jsx("option", { value: k, children: v }, k)))] })] }), (alkupvm || loppupvm || tyyppi) && (_jsx("button", { onClick: () => {
                                    setAlkupvm("");
                                    setLoppupvm("");
                                    setTyyppi("");
                                }, className: "text-xs text-gray-400 hover:text-gray-600", children: "Clear filters" }))] })] }), _jsx("div", { className: "bg-white border-b flex", children: VALILEHDET.map((v) => (_jsxs("button", { onClick: () => handleValiTabVaihto(v.avain), className: `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${aktiivinen === v.avain
                        ? "border-kitsas-600 text-kitsas-700"
                        : "border-transparent text-gray-500 hover:text-gray-700"}`, children: [v.otsikko, tositteet && aktiivinen === v.avain && (_jsxs("span", { className: "ml-1.5 text-xs text-gray-400", children: ["(", tositteet.length, ")"] }))] }, v.avain))) }), _jsx("div", { className: "flex-1 overflow-auto", children: isLoading ? (_jsx("p", { className: "text-gray-400 text-sm p-4", children: "Loading..." })) : (_jsxs("table", { className: "w-full text-sm border-collapse", children: [_jsx("thead", { className: "bg-gray-50 sticky top-0 z-10", children: table.getHeaderGroups().map((headerGroup) => (_jsx("tr", { className: "border-b", children: headerGroup.headers.map((header) => (_jsx("th", { className: "text-left px-3 py-2 font-medium text-gray-600 select-none", style: { width: header.getSize() }, onClick: header.column.getToggleSortingHandler(), children: _jsxs("div", { className: `flex items-center gap-1 ${header.column.getCanSort() ? "cursor-pointer hover:text-gray-900" : ""}`, children: [flexRender(header.column.columnDef.header, header.getContext()), header.column.getIsSorted() === "asc" && (_jsx(ChevronUp, { className: "w-3 h-3" })), header.column.getIsSorted() === "desc" && (_jsx(ChevronDown, { className: "w-3 h-3" }))] }) }, header.id))) }, headerGroup.id))) }), _jsx("tbody", { children: table.getRowModel().rows.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: columns.length, className: "text-center text-gray-400 py-8", children: "No vouchers" }) })) : (table.getRowModel().rows.map((row) => (_jsx("tr", { onClick: () => handleRiviKlikkaus(row.original), className: "border-b hover:bg-kitsas-50 cursor-pointer transition-colors", children: row.getVisibleCells().map((cell) => (_jsx("td", { className: "px-3 py-2", children: flexRender(cell.column.columnDef.cell, cell.getContext()) }, cell.id))) }, row.id)))) })] })) }), table.getPageCount() > 1 && (_jsxs("div", { className: "bg-white border-t px-4 py-2 flex items-center justify-between text-sm", children: [_jsxs("span", { className: "text-gray-500", children: ["Page ", table.getState().pagination.pageIndex + 1, " of", " ", table.getPageCount(), " (", tositteet?.length ?? 0, " total)"] }), _jsxs("div", { className: "flex items-center gap-1", children: [_jsx("button", { onClick: () => table.previousPage(), disabled: !table.getCanPreviousPage(), className: "p-1 rounded hover:bg-gray-100 disabled:opacity-40", children: _jsx(ChevronLeft, { className: "w-4 h-4" }) }), _jsx("button", { onClick: () => table.nextPage(), disabled: !table.getCanNextPage(), className: "p-1 rounded hover:bg-gray-100 disabled:opacity-40", children: _jsx(ChevronRight, { className: "w-4 h-4" }) })] })] }))] }));
}
