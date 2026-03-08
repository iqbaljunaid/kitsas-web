/**
 * OstolaskutSivu — saapuvien ostolaskujen hallinta
 *
 * Välilehdet: Received | Drafts | All
 * Toiminnot: lataa lasku (OCR-tunnistus), avaa kirjaukseen, poista
 */
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Eye, Trash2, Loader2 } from "lucide-react";
import {
  useOstolaskut,
  useOcrMutation,
  useUusiOstolaskuMutation,
  usePoistaOstolaskuMutation,
  type OstolaskuData,
  type OcrEhdotus,
} from "../../api/ostolaskut.js";
import { tositeTilaTeksti, TositeTila } from "@kitsas/domain";
import { OcrModal } from "./OcrModal.js";

const VALILEHDET = [
  { avain: "saapuneet", otsikko: "Received", params: { saapuneet: "1" } },
  { avain: "luonnos", otsikko: "Drafts", params: { luonnos: "1" } },
  { avain: "kaikki", otsikko: "All", params: { kaikki: "1" } },
] as const;

type TabAvain = (typeof VALILEHDET)[number]["avain"];

function tilaBadge(tila: number): string {
  if (tila >= TositeTila.KIRJANPIDOSSA) return "bg-green-50 text-green-700";
  if (tila === TositeTila.LUONNOS) return "bg-yellow-50 text-yellow-700";
  return "bg-blue-50 text-blue-700"; // SAAPUNUT, TARKASTETTU, HYVAKSYTTY
}

function OstolaskuRivi({
  lasku,
  onPoista,
}: {
  lasku: OstolaskuData;
  onPoista: (id: number) => void;
}) {
  const navigate = useNavigate();

  return (
    <tr className="border-b hover:bg-gray-50 text-sm">
      <td className="px-3 py-2 font-mono">{lasku.laskupvm ?? lasku.pvm ?? "—"}</td>
      <td className="px-3 py-2 font-mono text-gray-500">{lasku.erapvm ?? "—"}</td>
      <td className="px-3 py-2 text-gray-600 text-xs">{lasku.kumppaniNimi ?? "—"}</td>
      <td className="px-3 py-2">{lasku.otsikko ?? "—"}</td>
      <td className="px-3 py-2">
        <span
          className={`text-xs px-1.5 py-0.5 rounded ${tilaBadge(lasku.tila ?? 0)}`}
        >
          {tositeTilaTeksti(lasku.tila ?? 0, "en")}
        </span>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => void navigate(`/kirjaus/${lasku.id}`)}
            className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
            title="Open in entry editor"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (lasku.id && window.confirm("Delete this purchase invoice?")) {
                onPoista(lasku.id);
              }
            }}
            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export function OstolaskutSivu() {
  const [aktiivinen, setAktiivinen] = useState<TabAvain>("saapuneet");
  const [pendingOcr, setPendingOcr] = useState<{
    ehdotus: OcrEhdotus;
    tiedosto: File;
  } | null>(null);
  const [virhe, setVirhe] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const valilehti = VALILEHDET.find((v) => v.avain === aktiivinen)!;

  const { data: laskut, isLoading } = useOstolaskut(valilehti.params);
  const ocrMutation = useOcrMutation();
  const uusiMutation = useUusiOstolaskuMutation();
  const poistaMutation = usePoistaOstolaskuMutation();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const tiedosto = e.target.files?.[0];
    if (!e.target.files) return;
    // Nollaa input jotta sama tiedosto voidaan valita uudelleen
    e.target.value = "";
    if (!tiedosto) return;

    setVirhe(null);
    ocrMutation.mutate(tiedosto, {
      onSuccess: (ehdotus) => {
        setPendingOcr({ ehdotus, tiedosto });
      },
      onError: (err) => {
        setVirhe(`OCR failed: ${err.message}`);
      },
    });
  }

  function handleVahvista(formData: FormData) {
    uusiMutation.mutate(formData, {
      onSuccess: () => {
        setPendingOcr(null);
        setAktiivinen("saapuneet");
      },
      onError: (err) => {
        setVirhe(`Save failed: ${err.message}`);
      },
    });
  }

  function handlePoista(id: number) {
    poistaMutation.mutate(id);
  }

  const isOcrPending = ocrMutation.isPending;
  const isUusiPending = uusiMutation.isPending;

  return (
    <div className="flex flex-col h-full">
      {/* Otsikkorivi */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Purchase Invoices</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {laskut ? `${laskut.length} invoice${laskut.length !== 1 ? "s" : ""}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Piilotettu tiedostovalitsin */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/jpeg,image/png"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isOcrPending}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 disabled:opacity-60 transition-colors"
          >
            {isOcrPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                Upload Invoice
              </>
            )}
          </button>
        </div>
      </div>

      {/* Virheviesti */}
      {virhe && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700 flex justify-between items-center">
          <span>{virhe}</span>
          <button
            type="button"
            onClick={() => setVirhe(null)}
            className="text-red-400 hover:text-red-600 ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Välilehdet */}
      <div className="bg-white border-b flex">
        {VALILEHDET.map((v) => (
          <button
            key={v.avain}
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

      {/* Taulukko */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <p className="text-gray-400 text-sm p-4">Loading...</p>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr className="border-b">
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                  Invoice date
                </th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                  Due date
                </th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-36">
                  Supplier
                </th>
                <th className="text-left px-3 py-2 font-medium text-gray-600">
                  Description
                </th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                  Status
                </th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {!laskut || laskut.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-gray-400 py-8">
                    {aktiivinen === "saapuneet"
                      ? "No received invoices. Upload one to get started."
                      : "No invoices"}
                  </td>
                </tr>
              ) : (
                laskut.map((l) => (
                  <OstolaskuRivi
                    key={l.id}
                    lasku={l}
                    onPoista={handlePoista}
                  />
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* OCR-modaali */}
      {pendingOcr && (
        <OcrModal
          ehdotus={pendingOcr.ehdotus}
          tiedosto={pendingOcr.tiedosto}
          isPending={isUusiPending}
          onSulje={() => setPendingOcr(null)}
          onVahvista={handleVahvista}
        />
      )}
    </div>
  );
}
