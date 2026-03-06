/**
 * KiertoSivu — tositteen hyväksyntäkierto (approval workflow)
 *
 * Phase 2: Listaa kierrossa olevat tositteet ja tarjoaa
 * hyväksyntä-/tarkistus-/hylkäystoiminnot.
 */
import { useNavigate } from "react-router-dom";
import { useTositteet, useMuutaTilaMutation } from "../../api/tositteet.js";
import { tositeTilaTeksti, TositeTila } from "@kitsas/domain";
import type { TositeData } from "@kitsas/domain";
import { CheckCircle, XCircle, Eye } from "lucide-react";

const KIERTO_TILAT: Record<number, { label: string; color: string }> = {
  [TositeTila.SAAPUNUT]: { label: "Received", color: "bg-blue-50 text-blue-700" },
  [TositeTila.TARKASTETTU]: { label: "Checked", color: "bg-yellow-50 text-yellow-700" },
  [TositeTila.HYVAKSYTTY]: { label: "Approved", color: "bg-green-50 text-green-700" },
  [TositeTila.HYLATTY]: { label: "Rejected", color: "bg-red-50 text-red-700" },
};

function TilaKortti({
  otsikko,
  tositteet,
}: {
  otsikko: string;
  tositteet: TositeData[];
}) {
  if (tositteet.length === 0) return null;
  return (
    <div className="mb-1">
      <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide px-3 py-1 bg-gray-50 border-b">
        {otsikko} ({tositteet.length})
      </h3>
    </div>
  );
}

export function KiertoSivu() {
  const navigate = useNavigate();
  const muutaTila = useMuutaTilaMutation();

  const { data: saapuneet, isLoading: loadingSaapuneet } = useTositteet({
    saapuneet: "1",
  });

  const kierrossa = saapuneet ?? [];

  const grouped: Record<number, TositeData[]> = {
    [TositeTila.SAAPUNUT]: kierrossa.filter(
      (t) => t.tila === TositeTila.SAAPUNUT
    ),
    [TositeTila.TARKASTETTU]: kierrossa.filter(
      (t) => t.tila === TositeTila.TARKASTETTU
    ),
    [TositeTila.HYVAKSYTTY]: kierrossa.filter(
      (t) => t.tila === TositeTila.HYVAKSYTTY
    ),
    [TositeTila.HYLATTY]: kierrossa.filter(
      (t) => t.tila === TositeTila.HYLATTY
    ),
  };

  const handleTila = (id: number, tila: number) => {
    muutaTila.mutate({ id, tila });
  };

  if (loadingSaapuneet) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-4">Workflow</h2>
        <p className="text-gray-400 text-sm">Loading...</p>
      </div>
    );
  }

  if (kierrossa.length === 0) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-2">Workflow</h2>
        <p className="text-gray-400 text-sm">No vouchers in workflow.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b px-4 py-3">
        <h2 className="text-lg font-semibold">Workflow</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          {kierrossa.length} voucher{kierrossa.length !== 1 ? "s" : ""} in
          workflow
        </p>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr className="border-b">
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                Date
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600">
                Heading
              </th>
              <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">
                Status
              </th>
              <th className="text-right px-3 py-2 font-medium text-gray-600 w-36">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                TositeTila.SAAPUNUT,
                TositeTila.TARKASTETTU,
                TositeTila.HYVAKSYTTY,
                TositeTila.HYLATTY,
              ] as number[]
            ).map((tila) => {
              const ryhmaTositteet = grouped[tila] ?? [];
              if (ryhmaTositteet.length === 0) return null;
              const tilaInfo = KIERTO_TILAT[tila];
              return [
                <tr key={`header-${tila}`}>
                  <td
                    colSpan={4}
                    className="px-3 py-1.5 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-t"
                  >
                    {tilaInfo?.label} ({ryhmaTositteet.length})
                  </td>
                </tr>,
                ...ryhmaTositteet.map((t: TositeData) => (
                  <tr
                    key={t.id}
                    className="border-b hover:bg-gray-50"
                  >
                    <td className="px-3 py-2 font-mono text-sm">{t.pvm}</td>
                    <td className="px-3 py-2">
                      <span className="font-medium">{t.otsikko ?? "—"}</span>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded ${tilaInfo?.color ?? ""}`}
                      >
                        {tositeTilaTeksti(t.tila, "en")}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        {/* View in editor */}
                        <button
                          onClick={() => void navigate(`/kirjaus/${t.id}`)}
                          className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
                          title="Open in editor"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Check (if received) */}
                        {t.tila === TositeTila.SAAPUNUT && (
                          <button
                            onClick={() =>
                              t.id && handleTila(t.id, TositeTila.TARKASTETTU)
                            }
                            disabled={muutaTila.isPending}
                            className="p-1 text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40"
                            title="Mark as checked"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}

                        {/* Approve */}
                        {(t.tila === TositeTila.SAAPUNUT ||
                          t.tila === TositeTila.TARKASTETTU) && (
                          <button
                            onClick={() =>
                              t.id && handleTila(t.id, TositeTila.HYVAKSYTTY)
                            }
                            disabled={muutaTila.isPending}
                            className="p-1 text-gray-400 hover:text-green-600 transition-colors disabled:opacity-40"
                            title="Approve"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}

                        {/* Reject */}
                        {t.tila !== TositeTila.HYLATTY && (
                          <button
                            onClick={() =>
                              t.id && handleTila(t.id, TositeTila.HYLATTY)
                            }
                            disabled={muutaTila.isPending}
                            className="p-1 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-40"
                            title="Reject"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )),
              ];
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
