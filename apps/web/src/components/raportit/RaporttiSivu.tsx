/**
 * RaporttiSivu — kirjanpitoraporttien näyttäminen
 *
 * Tukee kaikkia raportit.json DSL -raporttityyppejä:
 * tulos/yleinen, tase/yleinen, jne.
 * Formataatit: näyttö + CSV-lataus
 */
import { useState } from "react";
import { Download, RefreshCw, FileText } from "lucide-react";
import { useRaporttiLista, useRaportti, type RaporttiRivi } from "../../api/raportit.js";
import { useAuthStore } from "../../stores/authStore.js";
import { api } from "../../api/client.js";

function euroFormaatti(sentit: number, negatiivinen: boolean): string {
  // negatiivinen-lippu: kulurivi — näytä itseisarvo (kustannus näytetään positiivisena)
  const arvo = negatiivinen ? -sentit : sentit;
  if (arvo === 0) return "—";
  const eur = arvo / 100;
  return eur.toLocaleString("fi-FI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " €";
}

function RaporttiRiviKomponentti({ rivi }: { rivi: RaporttiRivi }) {
  const [auki, setAuki] = useState(false);
  const sisennys = `pl-${(rivi.taso ?? 0) * 4 + 3}`;
  const arvoTeksti = euroFormaatti(rivi.saldo, rivi.negatiivinen);
  const onNolla = rivi.saldo === 0;

  return (
    <>
      <tr
        className={`border-b ${rivi.onValiyhteensa ? "bg-gray-50" : "hover:bg-gray-50"} ${rivi.tilit ? "cursor-pointer" : ""}`}
        onClick={() => rivi.tilit && setAuki(!auki)}
      >
        <td
          className={`py-1.5 pr-3 text-sm ${sisennys} ${
            rivi.tyyli === "bold" ? "font-semibold" : ""
          } ${onNolla ? "text-gray-400" : ""}`}
        >
          {rivi.tilit && (
            <span className="mr-1 text-xs text-gray-400">
              {auki ? "▾" : "▸"}
            </span>
          )}
          {rivi.label}
        </td>
        <td
          className={`py-1.5 pl-3 text-right font-mono text-sm w-32 ${
            rivi.tyyli === "bold" ? "font-semibold" : ""
          } ${onNolla ? "text-gray-400" : ""}`}
        >
          {arvoTeksti}
        </td>
      </tr>
      {auki &&
        rivi.tilit?.map((t) => (
          <tr key={t.numero} className="bg-blue-50/50 border-b">
            <td className={`py-1 pr-3 text-xs text-gray-600 pl-${(rivi.taso ?? 0) * 4 + 7}`}>
              {t.numero} {t.nimi}
            </td>
            <td className="py-1 pl-3 text-right font-mono text-xs text-gray-600 w-32">
              {euroFormaatti(t.saldo, rivi.negatiivinen)}
            </td>
          </tr>
        ))}
    </>
  );
}

export function RaporttiSivu() {
  const bookId = useAuthStore((s) => s.bookId) ?? "";
  const [raporttiTyyppi, setRaporttiTyyppi] = useState("tulos/yleinen");
  const [alkupvm, setAlkupvm] = useState(
    new Date().getFullYear() + "-01-01"
  );
  const [loppupvm, setLoppupvm] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const { data: lista } = useRaporttiLista("en");
  const {
    data: raportti,
    isLoading,
    refetch,
    isError,
    error,
  } = useRaportti(raporttiTyyppi, alkupvm, loppupvm, "en");

  const csvUrl = `/api/v1/books/${bookId}/raportit/${encodeURIComponent(raporttiTyyppi)}?alkupvm=${alkupvm}&loppupvm=${loppupvm}&kieli=en&fmt=csv`;
  const pdfUrl = `/api/v1/books/${bookId}/raportit/${encodeURIComponent(raporttiTyyppi)}?alkupvm=${alkupvm}&loppupvm=${loppupvm}&kieli=en&fmt=pdf`;

  return (
    <div className="flex flex-col h-full">
      {/* Header + controls */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Reports</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void refetch()}
              disabled={isLoading}
              className="p-1.5 text-gray-400 hover:text-kitsas-600 transition-colors disabled:opacity-40"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => void api.downloadFile(
                pdfUrl,
                `raportti-${raporttiTyyppi.replace("/", "-")}.pdf`
              )}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 transition-colors"
            >
              <FileText className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void api.downloadFile(
                csvUrl,
                `raportti-${raporttiTyyppi.replace("/", "-")}.csv`
              )}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-kitsas-600 transition-colors"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500">Report</label>
            <select
              value={raporttiTyyppi}
              onChange={(e) => setRaporttiTyyppi(e.target.value)}
              className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            >
              {lista?.map((r) => (
                <option key={r.tyyppi} value={r.tyyppi}>
                  {r.nimi}
                </option>
              ))}
            </select>
          </div>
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
        </div>
      </div>

      {/* Report content */}
      <div className="flex-1 overflow-auto p-4">
        {isLoading && (
          <p className="text-gray-400 text-sm">Loading...</p>
        )}
        {isError && (
          <p className="text-red-500 text-sm">
            {(error as Error).message}
          </p>
        )}
        {raportti && (
          <div className="max-w-2xl mx-auto">
            <div className="mb-4">
              <h3 className="text-base font-semibold">{raportti.nimi}</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {raportti.alkupvm} — {raportti.loppupvm}
              </p>
            </div>
            <table className="w-full border-collapse">
              <tbody>
                {raportti.rivit.map((rivi, i) => (
                  <RaporttiRiviKomponentti key={i} rivi={rivi} />
                ))}
              </tbody>
            </table>
            {raportti.rivit.length === 0 && (
              <p className="text-gray-400 text-sm text-center py-8">
                No accounting entries for this period.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
