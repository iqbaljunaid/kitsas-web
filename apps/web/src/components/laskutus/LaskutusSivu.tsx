/**
 * LaskutusSivu — myyntilaskujen hallinta
 *
 * Välilehdet: Ready/Sent | Drafts | All
 * Toiminnot: uusi lasku, muokkaa, lähetä, lataa FinVoice
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Download, Send, Eye, FileText } from "lucide-react";
import {
  useMyyntilaskut,
  useMuutaLaskunTilaMutation,
  useLahetaLaskuMutation,
  finvoiceUrl,
  laskuPdfUrl,
  type LaskuData,
} from "../../api/laskutus.js";
import { tositeTilaTeksti, TositeTila } from "@kitsas/domain";
import { useAuthStore } from "../../stores/authStore.js";
import { api } from "../../api/client.js";

const VALILEHDET = [
  { avain: "active", otsikko: "Invoices", params: {} },
  { avain: "luonnos", otsikko: "Drafts", params: { tila: "luonnos" } },
  { avain: "kaikki", otsikko: "All", params: { tila: "kaikki" } },
] as const;

type TabAvain = (typeof VALILEHDET)[number]["avain"];

function tilaBadge(tila: number): string {
  if (tila >= TositeTila.LAHETETTYLASKU)
    return "bg-green-50 text-green-700";
  if (tila >= TositeTila.VALMISLASKU)
    return "bg-blue-50 text-blue-700";
  return "bg-yellow-50 text-yellow-700";
}

function LaskuRivi({
  lasku,
  onLaheta,
}: {
  lasku: LaskuData;
  onLaheta: (id: number) => void;
}) {
  const navigate = useNavigate();
  const bookId = useAuthStore((s) => s.bookId) ?? "";

  return (
    <tr className="border-b hover:bg-gray-50 text-sm">
      <td className="px-3 py-2 font-mono text-gray-500">
        {lasku.sarja}{lasku.tunniste}
      </td>
      <td className="px-3 py-2 font-mono">{lasku.laskupvm ?? lasku.pvm}</td>
      <td className="px-3 py-2 font-mono text-gray-500">{lasku.erapvm ?? "—"}</td>
      <td className="px-3 py-2 text-gray-600 text-xs">{lasku.kumppaniNimi ?? "—"}</td>
      <td className="px-3 py-2">{lasku.otsikko ?? "—"}</td>
      <td className="px-3 py-2 text-right font-mono">
        {lasku.yhteensa
          ? `${lasku.yhteensa.brutto.toFixed(2)} €`
          : "—"}
      </td>
      <td className="px-3 py-2">
        <span className={`text-xs px-1.5 py-0.5 rounded ${tilaBadge(lasku.tila ?? 0)}`}>
          {tositeTilaTeksti(lasku.tila ?? 0, "en")}
        </span>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => void navigate(`/laskutus/${lasku.id}`)}
            className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
            title="Open"
          >
            <Eye className="w-4 h-4" />
          </button>
          {lasku.tila !== undefined && lasku.tila < TositeTila.LAHETETTYLASKU && (
            <button
              onClick={() => lasku.id && onLaheta(lasku.id)}
              className="p-1 text-gray-400 hover:text-green-600 transition-colors"
              title="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void api.downloadFile(
              laskuPdfUrl(bookId, lasku.id!),
              `lasku-${lasku.sarja ?? "MY"}${lasku.tunniste ?? lasku.id}.pdf`
            )}
            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
            title="Download PDF"
          >
            <FileText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void api.downloadFile(
              finvoiceUrl(bookId, lasku.id!),
              `lasku-${lasku.sarja ?? "MY"}${lasku.tunniste ?? lasku.id}.xml`
            )}
            className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
            title="Download FinVoice XML"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export function LaskutusSivu() {
  const navigate = useNavigate();
  const [aktiivinen, setAktiivinen] = useState<TabAvain>("active");
  const valilehti = VALILEHDET.find((v) => v.avain === aktiivinen)!;

  const { data: laskut, isLoading } = useMyyntilaskut(valilehti.params);
  const lahetaMutation = useLahetaLaskuMutation();

  const handleLaheta = (id: number) => {
    const email = window.prompt("Enter recipient email address (leave blank for FinVoice only):");
    if (email === null) return; // cancelled
    lahetaMutation.mutate({ id, email: email || undefined });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Invoicing</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {laskut ? `${laskut.length} invoice${laskut.length !== 1 ? "s" : ""}` : ""}
          </p>
        </div>
        <Link
          to="/laskutus/uusi"
          className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New invoice
        </Link>
      </div>

      {/* Tabs */}
      <div role="tablist" className="bg-white border-b flex">
        {VALILEHDET.map((v) => (
          <button
            key={v.avain}
            role="tab"
            aria-selected={aktiivinen === v.avain}
            onClick={() => setAktiivinen(v.avain)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              aktiivinen === v.avain
                ? "border-kitsas-600 text-kitsas-700"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {v.otsikko}
            {laskut && aktiivinen === v.avain && (
              <span className="ml-1.5 text-xs text-gray-400">({laskut.length})</span>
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
              <tr className="border-b">
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-20">Number</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Invoice date</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Due date</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-36">Customer</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600">Description</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-28">Total</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Status</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!laskut || laskut.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-gray-400 py-8">
                    No invoices
                  </td>
                </tr>
              ) : (
                laskut.map((l) => (
                  <LaskuRivi key={l.id} lasku={l} onLaheta={handleLaheta} />
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {lahetaMutation.isSuccess && (
        <div className="bg-green-50 border-t border-green-200 px-4 py-2 text-sm text-green-700">
          {(lahetaMutation.data as { viesti?: string })?.viesti ?? "Invoice sent"}
        </div>
      )}
      {lahetaMutation.isError && (
        <div className="bg-red-50 border-t border-red-200 px-4 py-2 text-sm text-red-700">
          Send failed: {lahetaMutation.error?.message}
        </div>
      )}
    </div>
  );
}
