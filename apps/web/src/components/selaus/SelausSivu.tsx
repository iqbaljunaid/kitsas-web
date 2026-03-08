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
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useTositteet } from "../../api/tositteet.js";
import { tositeTilaTeksti } from "@kitsas/domain";
import type { TositeData } from "@kitsas/domain";

const TYYPIT: Record<number, string> = {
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
] as const;

type ValiTabAvain = (typeof VALILEHDET)[number]["avain"];

export function SelausSivu() {
  const navigate = useNavigate();
  const [aktiivinen, setAktiivinen] = useState<ValiTabAvain>("kirjanpidossa");
  const [alkupvm, setAlkupvm] = useState("");
  const [loppupvm, setLoppupvm] = useState("");
  const [tyyppi, setTyyppi] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  const valilehti = VALILEHDET.find((v) => v.avain === aktiivinen)!;

  const queryParams: Record<string, string> = {
    ...valilehti.params,
    ...(alkupvm && { alkupvm }),
    ...(loppupvm && { loppupvm }),
    ...(tyyppi && { tyyppi }),
  };

  const { data: tositteet, isLoading } = useTositteet(queryParams);

  const columns = useMemo<ColumnDef<TositeData>[]>(
    () => [
      {
        accessorKey: "pvm",
        header: "Date",
        cell: (ctx) => (
          <span className="font-mono text-sm">{ctx.getValue() as string}</span>
        ),
        size: 110,
      },
      {
        id: "tunniste",
        header: "ID",
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <span className="font-mono text-sm text-gray-500">
              {row.sarja}{row.tunniste}
            </span>
          );
        },
        size: 70,
      },
      {
        accessorKey: "tyyppi",
        header: "Type",
        cell: (ctx) => (
          <span className="text-xs text-gray-500">
            {TYYPIT[ctx.getValue() as number] ?? `#${ctx.getValue()}`}
          </span>
        ),
        size: 100,
      },
      {
        accessorKey: "otsikko",
        header: "Heading",
        cell: (ctx) => (
          <span className="text-sm">{(ctx.getValue() as string) ?? "—"}</span>
        ),
      },
      {
        accessorKey: "kumppaniNimi",
        header: "Partner",
        cell: (ctx) => (
          <span className="text-xs text-gray-500">
            {(ctx.getValue() as string | undefined) ?? "—"}
          </span>
        ),
        size: 140,
      },
      {
        accessorKey: "tila",
        header: "Status",
        cell: (ctx) => {
          const tila = ctx.getValue() as number;
          const teksti = tositeTilaTeksti(tila, "en");
          const vari =
            tila >= 100
              ? "text-green-700 bg-green-50"
              : tila >= 50
                ? "text-yellow-700 bg-yellow-50"
                : "text-blue-700 bg-blue-50";
          return (
            <span className={`text-xs px-1.5 py-0.5 rounded ${vari}`}>
              {teksti}
            </span>
          );
        },
        size: 110,
      },
    ],
    []
  );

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

  const handleRiviKlikkaus = (tosite: TositeData) => {
    if (tosite.id) {
      void navigate(`/kirjaus/${tosite.id}`);
    }
  };

  const handleValiTabVaihto = (avain: ValiTabAvain) => {
    setAktiivinen(avain);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Otsikkopalkki + suodattimet */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Browse</h2>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500">From</label>
            <input
              type="date"
              value={alkupvm}
              onChange={(e) => setAlkupvm(e.target.value)}
              className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500">To</label>
            <input
              type="date"
              value={loppupvm}
              onChange={(e) => setLoppupvm(e.target.value)}
              className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500">Type</label>
            <select
              value={tyyppi}
              onChange={(e) => setTyyppi(e.target.value)}
              className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            >
              <option value="">All types</option>
              {Object.entries(TYYPIT).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {(alkupvm || loppupvm || tyyppi) && (
            <button
              onClick={() => {
                setAlkupvm("");
                setLoppupvm("");
                setTyyppi("");
              }}
              className="text-xs text-gray-400 hover:text-gray-600"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" className="bg-white border-b flex">
        {VALILEHDET.map((v) => (
          <button
            key={v.avain}
            role="tab"
            aria-selected={aktiivinen === v.avain}
            onClick={() => handleValiTabVaihto(v.avain)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              aktiivinen === v.avain
                ? "border-kitsas-600 text-kitsas-700"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {v.otsikko}
            {tositteet && aktiivinen === v.avain && (
              <span className="ml-1.5 text-xs text-gray-400">
                ({tositteet.length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <p className="text-gray-400 text-sm p-4">Loading...</p>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead className="bg-gray-50 sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="border-b">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="text-left px-3 py-2 font-medium text-gray-600 select-none"
                      style={{ width: header.getSize() }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <div
                        className={`flex items-center gap-1 ${header.column.getCanSort() ? "cursor-pointer hover:text-gray-900" : ""}`}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {header.column.getIsSorted() === "asc" && (
                          <ChevronUp className="w-3 h-3" />
                        )}
                        {header.column.getIsSorted() === "desc" && (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center text-gray-400 py-8"
                  >
                    No vouchers
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => handleRiviKlikkaus(row.original)}
                    className="border-b hover:bg-kitsas-50 cursor-pointer transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-3 py-2">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {table.getPageCount() > 1 && (
        <div className="bg-white border-t px-4 py-2 flex items-center justify-between text-sm">
          <span className="text-gray-500">
            Page {table.getState().pagination.pageIndex + 1} of{" "}
            {table.getPageCount()} ({tositteet?.length ?? 0} total)
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
