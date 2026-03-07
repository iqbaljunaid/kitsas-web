/**
 * ArkistoSivu — tilikauden arkistointi ja ZIP-lataus
 *
 * Listaa tilikaudet ja mahdollistaa kunkin tilikauden lataamisen
 * ZIP-arkistona (tositteet + viennit + tiedot).
 */
import { useState } from "react";
import { Download, Lock, Unlock, Archive } from "lucide-react";
import { useTilikaudet, arkistoUrl } from "../../api/arkisto.js";
import { api } from "../../api/client.js";
import {
  useTilinpaatokset,
  useLukitseTilikausiMutation,
  useAvaaTilikausiMutation,
  type TilinpaatosInfo,
} from "../../api/maaritys.js";
import { useAuthStore } from "../../stores/authStore.js";

export function ArkistoSivu() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const { data: kaudet, isLoading } = useTilikaudet();
  const { data: paatokset } = useTilinpaatokset();
  const lukisteMutation = useLukitseTilikausiMutation();
  const avaaMutation = useAvaaTilikausiMutation();
  const [viesti, setViesti] = useState<string | null>(null);

  const paatosMap = new Map<string, TilinpaatosInfo>(
    (paatokset ?? []).map((p) => [p.alkaa, p])
  );

  const handleLukitse = async (tilikausi: string) => {
    if (!confirm(`Lukita tilikausi ${tilikausi}? Lukittua tilikautta ei voi muokata.`)) return;
    const tulos = await lukisteMutation.mutateAsync(tilikausi);
    setViesti((tulos as { viesti?: string }).viesti ?? "Tilikausi lukittu");
  };

  const handleAvaa = async (tilikausi: string) => {
    if (!confirm(`Avata lukittu tilikausi ${tilikausi}?`)) return;
    const tulos = await avaaMutation.mutateAsync(tilikausi);
    setViesti((tulos as { viesti?: string }).viesti ?? "Tilikausi avattu");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Archive className="w-5 h-5 text-gray-500" />
          <h2 className="text-lg font-semibold">Archive</h2>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700">
            Download a fiscal year as a ZIP archive containing all vouchers, accounting entries, and attachment metadata.
            Lock a fiscal year to prevent further editing.
          </div>

          {/* Status viesti */}
          {viesti && (
            <div className="bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700">
              {viesti}
            </div>
          )}

          {/* Tilikaudet */}
          <div className="bg-white border rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 border-b">
              <span className="text-sm font-medium text-gray-700">Fiscal years</span>
            </div>

            {isLoading && (
              <p className="text-gray-400 text-sm px-4 py-3">Loading...</p>
            )}

            {!isLoading && (!kaudet || kaudet.length === 0) && (
              <p className="text-gray-400 text-sm px-4 py-3">
                No fiscal years found. Add a fiscal year in Settings.
              </p>
            )}

            {kaudet && kaudet.length > 0 && (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium text-gray-600">Period</th>
                    <th className="text-left px-4 py-2 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-2 font-medium text-gray-600">Closed</th>
                    <th className="text-right px-4 py-2 font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {kaudet.map((k) => {
                    const paatos = paatosMap.get(k.alkaa);
                    const lukittu = paatos?.lukittu ?? false;
                    return (
                      <tr key={k.alkaa} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-mono text-sm">
                          {k.alkaa} — {k.loppuu}
                        </td>
                        <td className="px-4 py-2.5">
                          {lukittu ? (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-red-50 text-red-700">
                              <Lock className="w-3 h-3" />
                              Locked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-green-50 text-green-700">
                              <Unlock className="w-3 h-3" />
                              Open
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-gray-500 text-xs">
                          {paatos?.paatospvm ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-2">
                            {/* ZIP-lataus */}
                            <button
                              type="button"
                              onClick={() => void api.downloadFile(
                                arkistoUrl(bookId, k.alkaa),
                                `arkisto_${k.alkaa}.zip`
                              )}
                              className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-kitsas-600 transition-colors"
                              title="Download ZIP archive"
                            >
                              <Download className="w-3.5 h-3.5" />
                              ZIP
                            </button>

                            {/* Lukitse / Avaa */}
                            {lukittu ? (
                              <button
                                onClick={() => void handleAvaa(k.alkaa)}
                                disabled={avaaMutation.isPending}
                                className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40"
                                title="Unlock fiscal year"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                Unlock
                              </button>
                            ) : (
                              <button
                                onClick={() => void handleLukitse(k.alkaa)}
                                disabled={lukisteMutation.isPending}
                                className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                                title="Lock fiscal year"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                Lock
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Import section */}
          <div className="bg-white border rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 border-b">
              <span className="text-sm font-medium text-gray-700">Import</span>
            </div>
            <div className="p-4 space-y-3">
              <TuontiOsio bookId={bookId} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TuontiOsio({ bookId }: { bookId: string }) {
  const [pdfTulos, setPdfTulos] = useState<Record<string, unknown> | null>(null);
  const [tilioteTulos, setTilioteTulos] = useState<Record<string, unknown> | null>(null);
  const [lataa, setLataa] = useState(false);

  const laheta = async (tyyppi: "pdf" | "tiliote", tiedosto: File) => {
    setLataa(true);
    try {
      const token = localStorage.getItem("token");
      const fd = new FormData();
      fd.append("file", tiedosto);
      const res = await fetch(`/api/v1/books/${bookId}/tuonti/${tyyppi}`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = (await res.json()) as Record<string, unknown>;
      if (tyyppi === "pdf") setPdfTulos(data);
      else setTilioteTulos(data);
    } catch {
      // virhe
    } finally {
      setLataa(false);
    }
  };

  return (
    <>
      {/* PDF-tuonti */}
      <div className="border rounded p-3">
        <p className="text-sm font-medium text-gray-700 mb-1">PDF invoice import</p>
        <p className="text-xs text-gray-500 mb-2">
          Upload a PDF invoice to extract data (date, amount, reference).
        </p>
        <input
          type="file"
          accept=".pdf"
          disabled={lataa}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void laheta("pdf", f);
          }}
          className="text-sm text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border file:border-gray-300 file:text-xs file:bg-white file:hover:bg-gray-50"
        />
        {pdfTulos && (
          <pre className="mt-2 text-xs bg-gray-50 rounded p-2 overflow-auto max-h-32">
            {JSON.stringify(pdfTulos, null, 2)}
          </pre>
        )}
      </div>

      {/* Tiliote-tuonti */}
      <div className="border rounded p-3">
        <p className="text-sm font-medium text-gray-700 mb-1">Bank statement import</p>
        <p className="text-xs text-gray-500 mb-2">
          Upload a TITO or CSV bank statement to parse transactions.
        </p>
        <input
          type="file"
          accept=".csv,.txt,.tito"
          disabled={lataa}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void laheta("tiliote", f);
          }}
          className="text-sm text-gray-600 file:mr-2 file:py-1 file:px-2 file:rounded file:border file:border-gray-300 file:text-xs file:bg-white file:hover:bg-gray-50"
        />
        {tilioteTulos && (
          <div className="mt-2">
            <p className="text-xs text-gray-600">
              Found {(tilioteTulos.yhteensa as Record<string, number>)?.tapahtumat ?? 0} transactions
            </p>
            <pre className="text-xs bg-gray-50 rounded p-2 overflow-auto max-h-32 mt-1">
              {JSON.stringify(tilioteTulos, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </>
  );
}
