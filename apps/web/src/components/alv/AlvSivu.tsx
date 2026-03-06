/**
 * AlvSivu — ALV-ilmoitusten hallinta
 *
 * Laskelma: valitse kausi → näytä VAT-erittely → tallenna ilmoitus
 * Historia: aiemmat ilmoitukset listalla
 * Lähetys: placeholder (OmaVero API)
 */
import { useState } from "react";
import { Send, Save, ChevronDown, ChevronUp } from "lucide-react";
import {
  useAlvLaskelma,
  useAlvIlmoitukset,
  useTallennaAlvMutation,
  useIlmoitaAlvMutation,
} from "../../api/alv.js";

function euroFormaatti(sentit: number): string {
  if (sentit === 0) return "—";
  return (sentit / 100).toLocaleString("fi-FI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " €";
}

function kausivali(vuosi: number, kvartaali: number): [string, string] {
  const kk = (kvartaali - 1) * 3 + 1;
  const alku = `${vuosi}-${String(kk).padStart(2, "0")}-01`;
  const loppuKk = kk + 2;
  const loppuPaiva = new Date(vuosi, loppuKk, 0).getDate();
  const loppu = `${vuosi}-${String(loppuKk).padStart(2, "0")}-${loppuPaiva}`;
  return [alku, loppu];
}

export function AlvSivu() {
  const nyt = new Date();
  const [vuosi, setVuosi] = useState(nyt.getFullYear());
  const [kvartaali, setKvartaali] = useState(Math.ceil((nyt.getMonth() + 1) / 3));
  const [naytaHistoria, setNaytaHistoria] = useState(false);
  const [viesti, setViesti] = useState<string | null>(null);

  const [alkupvm, loppupvm] = kausivali(vuosi, kvartaali);

  const { data: laskelma, isLoading: laskeeLoading } = useAlvLaskelma(alkupvm, loppupvm);
  const { data: historia } = useAlvIlmoitukset();
  const tallennaMutation = useTallennaAlvMutation();
  const ilmoitaMutation = useIlmoitaAlvMutation();

  const handleTallenna = async () => {
    if (!laskelma) return;
    await tallennaMutation.mutateAsync({
      alkupvm: laskelma.alkupvm,
      loppupvm: laskelma.loppupvm,
      json: {
        yhteenveto: laskelma.yhteenveto,
        erittely: laskelma.erittely,
      },
    });
    setViesti("VAT declaration saved.");
  };

  const handleIlmoita = async (id: number) => {
    const tulos = await ilmoitaMutation.mutateAsync(id);
    setViesti(tulos.viesti);
  };

  const vuodet = Array.from(
    { length: 5 },
    (_, i) => nyt.getFullYear() - i
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <h2 className="text-lg font-semibold">VAT Declarations</h2>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Period selector */}
          <div className="bg-white border rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              Calculate VAT declaration
            </h3>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-gray-500">Year</label>
                <select
                  value={vuosi}
                  onChange={(e) => setVuosi(parseInt(e.target.value))}
                  className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                >
                  {vuodet.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-gray-500">Quarter</label>
                <select
                  value={kvartaali}
                  onChange={(e) => setKvartaali(parseInt(e.target.value))}
                  className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                >
                  <option value={1}>Q1 (Jan–Mar)</option>
                  <option value={2}>Q2 (Apr–Jun)</option>
                  <option value={3}>Q3 (Jul–Sep)</option>
                  <option value={4}>Q4 (Oct–Dec)</option>
                </select>
              </div>
              <span className="text-xs text-gray-400">
                {alkupvm} — {loppupvm}
              </span>
            </div>
          </div>

          {/* Calculation result */}
          {laskeeLoading && (
            <p className="text-gray-400 text-sm">Calculating...</p>
          )}

          {laskelma && (
            <div className="bg-white border rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-gray-50 border-b">
                <span className="text-sm font-medium text-gray-700">
                  VAT breakdown
                </span>
              </div>

              {laskelma.erittely.length === 0 ? (
                <p className="text-gray-400 text-sm px-4 py-3">
                  No VAT transactions for this period.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Description</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600 w-20">Field</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600 w-16">VAT %</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600 w-28">Base</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600 w-28">VAT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {laskelma.erittely.map((e, i) => (
                      <tr key={i} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-2">{e.kuvaus}</td>
                        <td className="px-4 py-2 text-gray-500 font-mono text-xs">{e.kentta}</td>
                        <td className="px-4 py-2 text-gray-500">
                          {e.alvprosentti ?? "0"}%
                        </td>
                        <td className="px-4 py-2 text-right font-mono">
                          {euroFormaatti(e.peruste)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono">
                          {euroFormaatti(e.vero)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 border-t">
                    <tr className="border-b">
                      <td colSpan={4} className="px-4 py-2 text-sm text-gray-600">
                        Total output VAT (sales)
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-medium">
                        {euroFormaatti(laskelma.yhteenveto.myyntiVerotYht)}
                      </td>
                    </tr>
                    <tr className="border-b">
                      <td colSpan={4} className="px-4 py-2 text-sm text-gray-600">
                        Deductible input VAT (purchases)
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-medium text-green-700">
                        − {euroFormaatti(laskelma.yhteenveto.ostoVehennettyYht)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-2 text-sm font-semibold text-gray-700">
                        {laskelma.yhteenveto.maksettavaAlv >= 0
                          ? "VAT payable"
                          : "VAT refundable"}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono font-semibold ${
                          laskelma.yhteenveto.maksettavaAlv >= 0
                            ? "text-red-600"
                            : "text-green-700"
                        }`}
                      >
                        {euroFormaatti(
                          Math.abs(laskelma.yhteenveto.maksettavaAlv)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {/* Actions */}
              <div className="px-4 py-3 border-t flex items-center justify-end gap-2">
                <button
                  onClick={() => void handleTallenna()}
                  disabled={tallennaMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Save declaration
                </button>
              </div>
            </div>
          )}

          {/* Status message */}
          {viesti && (
            <div className="bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700">
              {viesti}
            </div>
          )}

          {/* History */}
          <div className="bg-white border rounded-lg overflow-hidden">
            <button
              onClick={() => setNaytaHistoria(!naytaHistoria)}
              className="w-full px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <span>
                Saved declarations
                {historia && historia.length > 0 && (
                  <span className="ml-2 text-xs text-gray-400">({historia.length})</span>
                )}
              </span>
              {naytaHistoria ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>

            {naytaHistoria && (
              <>
                {!historia || historia.length === 0 ? (
                  <p className="text-gray-400 text-sm px-4 py-3">
                    No saved declarations.
                  </p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-4 py-2 font-medium text-gray-600">Period</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-600">Saved</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-600">Status</th>
                        <th className="text-right px-4 py-2 font-medium text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historia.map((h) => {
                        const meta = h.json
                          ? (JSON.parse(h.json) as { tila?: string })
                          : null;
                        return (
                          <tr key={h.id} className="border-b hover:bg-gray-50">
                            <td className="px-4 py-2 font-mono text-sm">
                              {h.alkupvm} — {h.loppupvm}
                            </td>
                            <td className="px-4 py-2 text-gray-500 text-xs">
                              {new Date(h.luotu).toLocaleDateString("fi-FI")}
                            </td>
                            <td className="px-4 py-2">
                              {meta?.tila === "lahetetty_placeholder" ? (
                                <span className="text-xs px-1.5 py-0.5 rounded bg-green-50 text-green-700">
                                  Submitted
                                </span>
                              ) : (
                                <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-50 text-yellow-700">
                                  Saved
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-right">
                              {meta?.tila !== "lahetetty_placeholder" && (
                                <button
                                  onClick={() => void handleIlmoita(h.id)}
                                  disabled={ilmoitaMutation.isPending}
                                  className="flex items-center gap-1 text-xs text-gray-400 hover:text-green-600 transition-colors ml-auto disabled:opacity-40"
                                  title="Submit to Verohallinto"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  Submit
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
