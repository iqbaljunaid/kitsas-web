/**
 * KirjausSivu — kirjanpidon kirjauseditori
 *
 * Phase 2:
 * - Lataa olemassa olevan tositteen URL-parametrista (/kirjaus/:id)
 * - Tositteen tyyppi-valitsin
 * - LiitteetPaneeli tallennetun tositteen alle
 */
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useKirjausStore, onkoTasapainossa } from "../../stores/kirjausStore.js";
import { ViennitTaulukko } from "./ViennitTaulukko.js";
import { TositeOtsikko } from "./TositeOtsikko.js";
import { LiitteetPaneeli } from "./LiitteetPaneeli.js";
import { useTallennaTositeMutation } from "../../api/tositteet.js";
import { useTosite } from "../../api/tositteet.js";
import { TositeTila } from "@kitsas/domain";

const TYYPIT = [
  { arvo: 1, nimi: "Memo" },
  { arvo: 2, nimi: "Bank statement" },
  { arvo: 3, nimi: "Salary" },
  { arvo: 4, nimi: "VAT calculation" },
  { arvo: 5, nimi: "Bill of costs" },
  { arvo: 6, nimi: "Sales invoice" },
  { arvo: 7, nimi: "Purchase invoice" },
  { arvo: 8, nimi: "Transfer" },
  { arvo: 9, nimi: "Other" },
];

/** Lataa tosite id:n perusteella ja vie storeen */
function TositeLataus({ id }: { id: number }) {
  const { data: tositeData } = useTosite(id);
  const lataaTosite = useKirjausStore((s) => s.lataaTosite);
  const nykyinenId = useKirjausStore((s) => s.tosite?.id);

  useEffect(() => {
    if (tositeData && tositeData.id !== nykyinenId) {
      // Bigint serialization: viennit tulevat API:sta numereina
      const normalisoitu = {
        ...tositeData,
        viennit: tositeData.viennit?.map((v) => ({
          ...v,
          debet: v.debet != null ? BigInt(v.debet) : undefined,
          kredit: v.kredit != null ? BigInt(v.kredit) : undefined,
        })),
      };
      lataaTosite(normalisoitu);
    }
  }, [tositeData, nykyinenId, lataaTosite]);

  return null;
}

export function KirjausSivu() {
  const { id } = useParams<{ id?: string }>();
  const tositeId = id ? parseInt(id, 10) : undefined;

  const kirjausStore = useKirjausStore();
  const tallenna = useTallennaTositeMutation();
  const tasapainossa = onkoTasapainossa(kirjausStore);

  // Auto-initialize a new entry when navigating to /kirjaus without an ID
  useEffect(() => {
    if (!tositeId && !kirjausStore.tosite) {
      kirjausStore.nollaa();
    }
  }, [tositeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTallenna = async () => {
    if (!kirjausStore.tosite) return;
    await tallenna.mutateAsync({
      ...kirjausStore.tosite,
      tila: TositeTila.KIRJANPIDOSSA,
    });
  };

  const handleUusi = () => {
    kirjausStore.nollaa();
  };

  const tallennettuId = kirjausStore.tosite?.id;

  return (
    <div className="flex flex-col h-full">
      {/* Lataa tosite URL-parametrista */}
      {tositeId && <TositeLataus id={tositeId} />}

      {/* Yläpalkki */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Journal entry</h2>
          {kirjausStore.tosite && (
            <select
              value={kirjausStore.tosite.tyyppi ?? 1}
              onChange={(e) =>
                kirjausStore.paivitaKentta("tyyppi", parseInt(e.target.value, 10))
              }
              className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            >
              {TYYPIT.map((t) => (
                <option key={t.arvo} value={t.arvo}>
                  {t.nimi}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleUusi}
            className="text-sm px-3 py-1.5 border rounded-lg hover:bg-gray-50"
          >
            New
          </button>
          <button
            onClick={() => void handleTallenna()}
            disabled={
              !tasapainossa ||
              !kirjausStore.muutettu ||
              tallenna.isPending
            }
            className="text-sm px-4 py-1.5 bg-kitsas-600 text-white rounded-lg hover:bg-kitsas-700 disabled:opacity-40"
          >
            {tallenna.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {kirjausStore.tosite ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Tositteen otsikkotiedot */}
          <TositeOtsikko />

          {/* Vientitaulukko */}
          <div className="flex-1 overflow-hidden border-t">
            <ViennitTaulukko />
          </div>

          {/* Tasapainoindikaattori */}
          <div className="bg-white border-t px-4 py-2 flex justify-end gap-8 text-sm font-mono">
            <span>
              Debit:{" "}
              <span className="font-semibold">
                {(Number(kirjausStore.debetYht) / 100).toFixed(2)} €
              </span>
            </span>
            <span>
              Credit:{" "}
              <span className="font-semibold">
                {(Number(kirjausStore.kreditYht) / 100).toFixed(2)} €
              </span>
            </span>
            <span
              className={
                tasapainossa ? "tasapaino-ok" : "tasapaino-virhe"
              }
            >
              {tasapainossa ? "✓ Balanced" : "✗ Not balanced"}
            </span>
          </div>

          {/* Liitteet — näytetään vain tallennetulle tositteelle */}
          {tallennettuId && <LiitteetPaneeli tositeId={tallennettuId} />}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <div className="text-center">
            <p className="text-lg">No voucher open</p>
            <button
              onClick={handleUusi}
              className="mt-4 text-kitsas-600 hover:underline"
            >
              Create new entry
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
