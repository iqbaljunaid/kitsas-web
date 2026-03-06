/**
 * ViennitTaulukko — debet/kredit-vientien muokkaustaulukko
 *
 * Phase 2: TanStack Table -pohjainen toteutus tili-nimillä, ALV-koodilla
 * ja kohdennus-valinnalla. Vastaa Qt-ohjelman ViennitView + delegaatit.
 */
import { useKirjausStore } from "../../stores/kirjausStore.js";
import { useTilit, useKohdennukset } from "../../api/init.js";
import type { VientiData } from "@kitsas/domain";

/** Parsi tilin nimi json-kentästä */
function tilinNimi(json: string | null): string {
  if (!json) return "";
  try {
    const d = JSON.parse(json) as { nimi?: Record<string, string> };
    return d.nimi?.["en"] ?? d.nimi?.["fi"] ?? "";
  } catch {
    return "";
  }
}

/** Parsi kohdennus-nimi json-kentästä */
function kohdennusNimi(json: string | null): string {
  if (!json) return "";
  try {
    const d = JSON.parse(json) as { nimi?: Record<string, string> };
    return d.nimi?.["en"] ?? d.nimi?.["fi"] ?? "";
  } catch {
    return "";
  }
}

const ALV_VAIHTOEHDOT = [
  { koodi: 0, selite: "—" },
  { koodi: 11, selite: "Sales net" },
  { koodi: 21, selite: "Purchase net" },
  { koodi: 12, selite: "EU supply" },
  { koodi: 22, selite: "EU acquisition" },
  { koodi: 16, selite: "Sales gross" },
  { koodi: 27, selite: "Purchase gross" },
];

function EuroSyotto({
  arvo,
  onChange,
  placeholder,
}: {
  arvo: bigint | undefined;
  onChange: (arvo: bigint | undefined) => void;
  placeholder?: string;
}) {
  const nakyvaArvo = arvo !== undefined ? (Number(arvo) / 100).toFixed(2) : "";

  return (
    <input
      type="number"
      step="0.01"
      min="0"
      value={nakyvaArvo}
      placeholder={placeholder ?? "0.00"}
      onChange={(e) => {
        const val = parseFloat(e.target.value);
        if (isNaN(val) || val === 0) {
          onChange(undefined);
        } else {
          onChange(BigInt(Math.round(val * 100)));
        }
      }}
      className="w-full text-right font-mono text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded"
    />
  );
}

export function ViennitTaulukko() {
  const { tosite, paivitaVienti, lisaaVienti, poistaVienti, laskeYhteissummat } =
    useKirjausStore();
  const tilit = useTilit();
  const kohdennukset = useKohdennukset();

  const viennit: VientiData[] = tosite?.viennit ?? [];

  const handleMuutos = (indeksi: number, muutos: Partial<VientiData>) => {
    paivitaVienti(indeksi, muutos);
    laskeYhteissummat();
  };

  const handleLisaaRivi = () => {
    lisaaVienti({ tili: 0 });
  };

  const handlePoista = (indeksi: number) => {
    poistaVienti(indeksi);
    laskeYhteissummat();
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="overflow-auto flex-1">
        <table className="w-full text-sm border-collapse">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr className="border-b">
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-48">
                Account
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600">
                Description
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                VAT
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-24">
                VAT%
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-32">
                Allocation
              </th>
              <th className="text-right px-3 py-2 font-medium text-gray-600 w-28">
                Debit
              </th>
              <th className="text-right px-3 py-2 font-medium text-gray-600 w-28">
                Credit
              </th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {viennit.map((v, i) => {
              const valittuTili = tilit.find((t) => t.numero === v.tili);
              return (
                <tr key={i} className="border-b hover:bg-gray-50">
                  {/* Account selector */}
                  <td className="px-2 py-1">
                    <div className="flex flex-col">
                      <select
                        value={v.tili || ""}
                        onChange={(e) =>
                          handleMuutos(i, {
                            tili: parseInt(e.target.value, 10) || 0,
                          })
                        }
                        className="w-full text-sm border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent"
                      >
                        <option value="">— Account —</option>
                        {tilit.map((t) => (
                          <option key={t.numero} value={t.numero}>
                            {t.numero} {tilinNimi(t.json)}
                          </option>
                        ))}
                      </select>
                      {valittuTili && (
                        <span className="text-xs text-gray-400 px-1 truncate">
                          {tilinNimi(valittuTili.json)}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Description */}
                  <td className="px-1 py-1">
                    <input
                      type="text"
                      value={v.selite ?? ""}
                      onChange={(e) =>
                        handleMuutos(i, { selite: e.target.value })
                      }
                      className="w-full text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded"
                      placeholder="Description"
                    />
                  </td>

                  {/* VAT code */}
                  <td className="px-1 py-1">
                    <select
                      value={v.alvkoodi ?? 0}
                      onChange={(e) =>
                        handleMuutos(i, {
                          alvkoodi: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full text-xs border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent"
                    >
                      {ALV_VAIHTOEHDOT.map((a) => (
                        <option key={a.koodi} value={a.koodi}>
                          {a.selite}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* VAT % */}
                  <td className="px-1 py-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={v.alvprosentti ?? ""}
                      onChange={(e) =>
                        handleMuutos(i, {
                          alvprosentti: e.target.value
                            ? parseFloat(e.target.value)
                            : undefined,
                        })
                      }
                      disabled={!v.alvkoodi}
                      className="w-full text-sm px-2 py-1 border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded disabled:opacity-30"
                      placeholder="%"
                    />
                  </td>

                  {/* Allocation / cost center */}
                  <td className="px-1 py-1">
                    <select
                      value={v.kohdennus ?? 0}
                      onChange={(e) =>
                        handleMuutos(i, {
                          kohdennus: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full text-xs border-0 focus:outline-none focus:ring-1 focus:ring-kitsas-500 rounded bg-transparent"
                    >
                      <option value={0}>General</option>
                      {kohdennukset
                        .filter((k) => k.id > 0)
                        .map((k) => (
                          <option key={k.id} value={k.id}>
                            {kohdennusNimi(k.json)}
                          </option>
                        ))}
                    </select>
                  </td>

                  {/* Debit */}
                  <td className="px-1 py-1">
                    <EuroSyotto
                      arvo={v.debet}
                      onChange={(arvo) =>
                        handleMuutos(i, { debet: arvo, kredit: undefined })
                      }
                      placeholder="Debit"
                    />
                  </td>

                  {/* Credit */}
                  <td className="px-1 py-1">
                    <EuroSyotto
                      arvo={v.kredit}
                      onChange={(arvo) =>
                        handleMuutos(i, { kredit: arvo, debet: undefined })
                      }
                      placeholder="Credit"
                    />
                  </td>

                  {/* Delete row */}
                  <td className="px-1 py-1 text-center">
                    <button
                      onClick={() => handlePoista(i)}
                      className="text-gray-300 hover:text-red-500 transition-colors"
                      title="Remove row"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t px-3 py-2">
        <button
          onClick={handleLisaaRivi}
          className="text-sm text-kitsas-600 hover:text-kitsas-700 hover:underline"
        >
          + Add row
        </button>
      </div>
    </div>
  );
}
