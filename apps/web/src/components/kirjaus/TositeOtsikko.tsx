/**
 * TositeOtsikko — tositteen otsikkokenttien lomake
 */
import { useKirjausStore } from "../../stores/kirjausStore.js";
import { KumppaniHaku } from "../shared/KumppaniHaku.js";

export function TositeOtsikko() {
  const { tosite, paivitaKentta } = useKirjausStore();

  if (!tosite) return null;

  return (
    <div className="bg-white px-4 py-3 grid grid-cols-4 gap-4 border-b">
      {/* Päivämäärä */}
      <div>
        <label htmlFor="tosite-pvm" className="block text-xs text-gray-500 mb-1">Date</label>
        <input
          id="tosite-pvm"
          type="date"
          value={tosite.pvm}
          onChange={(e) => paivitaKentta("pvm", e.target.value)}
          className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500"
        />
      </div>

      {/* Otsikko */}
      <div className="col-span-2">
        <label htmlFor="tosite-otsikko" className="block text-xs text-gray-500 mb-1">Heading</label>
        <input
          id="tosite-otsikko"
          type="text"
          value={tosite.otsikko ?? ""}
          onChange={(e) => paivitaKentta("otsikko", e.target.value)}
          placeholder="Voucher heading"
          className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500"
        />
      </div>

      {/* Sarja */}
      <div>
        <label htmlFor="tosite-sarja" className="block text-xs text-gray-500 mb-1">Series</label>
        <input
          id="tosite-sarja"
          type="text"
          value={tosite.sarja ?? ""}
          onChange={(e) => paivitaKentta("sarja", e.target.value)}
          placeholder="e.g. A"
          maxLength={10}
          className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-kitsas-500"
        />
      </div>

      {/* Kumppani */}
      <div className="col-span-2">
        <label className="block text-xs text-gray-500 mb-1">Partner</label>
        <KumppaniHaku
          value={tosite.kumppani}
          onChange={(kumpId) => paivitaKentta("kumppani", kumpId)}
          placeholder="Search partner..."
        />
      </div>
    </div>
  );
}
