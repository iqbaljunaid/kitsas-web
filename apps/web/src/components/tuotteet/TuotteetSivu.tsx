/**
 * TuotteetSivu — tuotteiden ja palveluiden hallinta (CRUD)
 *
 * Toiminnot: luo uusi tuote, muokkaa, poista
 * Kentät: nimike, hinta, alvprosentti, yksikko
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Plus, Pencil, Trash2, X, Check } from "lucide-react";
import {
  useTuotteet,
  useUusiTuoteMutation,
  usePaivitaTuoteMutation,
  usePoistaTuoteMutation,
  parseTuoteJson,
  type TuoteRivi,
} from "../../api/tuotteet.js";

const ALV_VAIHTOEHDOT = [0, 10, 14, 24, 25.5];

type TuoteFormData = {
  nimike: string;
  hinta: string;
  alvprosentti: string;
  yksikko: string;
};

function muodostaPayload(data: TuoteFormData): { nimike: string; json: string } {
  const tj: { hinta?: number; alvprosentti?: number; yksikko?: string } = {};
  const hinta = parseFloat(data.hinta);
  if (!isNaN(hinta)) tj.hinta = hinta;
  const alvp = parseFloat(data.alvprosentti);
  if (!isNaN(alvp)) tj.alvprosentti = alvp;
  if (data.yksikko.trim()) tj.yksikko = data.yksikko.trim();
  return { nimike: data.nimike, json: JSON.stringify(tj) };
}

export function TuotteetSivu() {
  const [luoUusi, setLuoUusi] = useState(false);
  const [muokattava, setMuokattava] = useState<TuoteRivi | null>(null);
  const [virhe, setVirhe] = useState<string | null>(null);

  const { data: tuotteet = [], isLoading } = useTuotteet();
  const uusiMutation = useUusiTuoteMutation();
  const paivitaMutation = usePaivitaTuoteMutation();
  const poistaMutation = usePoistaTuoteMutation();

  const { register, handleSubmit, reset, formState: { errors } } =
    useForm<TuoteFormData>({
      defaultValues: { nimike: "", hinta: "", alvprosentti: "24", yksikko: "" },
    });

  function aloitaLuonti() {
    setMuokattava(null);
    reset({ nimike: "", hinta: "", alvprosentti: "24", yksikko: "" });
    setLuoUusi(true);
    setVirhe(null);
  }

  function aloitaMuokkaus(t: TuoteRivi) {
    const tj = parseTuoteJson(t);
    setMuokattava(t);
    setLuoUusi(false);
    reset({
      nimike: t.nimike ?? "",
      hinta: tj.hinta !== undefined ? String(tj.hinta) : "",
      alvprosentti: tj.alvprosentti !== undefined ? String(tj.alvprosentti) : "24",
      yksikko: tj.yksikko ?? "",
    });
    setVirhe(null);
  }

  function peruuta() {
    setMuokattava(null);
    setLuoUusi(false);
  }

  const handleSave = handleSubmit(async (data) => {
    const payload = muodostaPayload(data);
    try {
      if (muokattava) {
        await paivitaMutation.mutateAsync({ id: muokattava.id, ...payload });
      } else {
        await uusiMutation.mutateAsync(payload);
      }
      peruuta();
    } catch (err) {
      setVirhe(err instanceof Error ? err.message : "Save failed");
    }
  });

  async function handlePoista(t: TuoteRivi) {
    if (!window.confirm(`Delete product "${t.nimike ?? ""}"?`)) return;
    setVirhe(null);
    try {
      await poistaMutation.mutateAsync(t.id);
    } catch (err) {
      setVirhe(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const isSaving = uusiMutation.isPending || paivitaMutation.isPending;
  const naytaLomake = luoUusi || muokattava !== null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Products</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {tuotteet.length > 0
              ? `${tuotteet.length} product${tuotteet.length !== 1 ? "s" : ""}`
              : ""}
          </p>
        </div>
        <button
          onClick={aloitaLuonti}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New product
        </button>
      </div>

      {/* Error banner */}
      {virhe && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700 flex items-center justify-between">
          <span>{virhe}</span>
          <button onClick={() => setVirhe(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create / Edit form */}
      {naytaLomake && (
        <div className="bg-blue-50 border-b px-4 py-3">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            {muokattava ? "Edit product" : "New product"}
          </h3>
          <form onSubmit={(e) => { void handleSave(e); }}>
            <div className="grid grid-cols-2 gap-3 mb-3 max-w-xl">
              <div className="col-span-2">
                <label htmlFor="tuote-nimike" className="block text-xs text-gray-500 mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="tuote-nimike"
                  {...register("nimike", { required: true })}
                  className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                    errors.nimike ? "border-red-400" : ""
                  }`}
                  placeholder="Product or service name"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Unit price €</label>
                <input
                  {...register("hinta")}
                  type="number"
                  step="0.01"
                  min="0"
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">VAT %</label>
                <select
                  {...register("alvprosentti")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                >
                  {ALV_VAIHTOEHDOT.map((v) => (
                    <option key={v} value={v}>{v}%</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Unit</label>
                <input
                  {...register("yksikko")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                  placeholder="kpl, h, m²..."
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                {isSaving ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                onClick={peruuta}
                className="px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <p className="text-gray-400 text-sm p-4">Loading...</p>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr className="border-b">
                <th className="text-left px-3 py-2 font-medium text-gray-600">Name</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-32">Unit price €</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">VAT %</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-20">Unit</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tuotteet.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-gray-400 py-8">
                    No products yet
                  </td>
                </tr>
              ) : (
                tuotteet.map((t) => {
                  const tj = parseTuoteJson(t);
                  return (
                    <tr
                      key={t.id}
                      className={`border-b hover:bg-gray-50 ${
                        muokattava?.id === t.id ? "bg-blue-50" : ""
                      }`}
                    >
                      <td className="px-3 py-2 font-medium">{t.nimike ?? "—"}</td>
                      <td className="px-3 py-2 text-right font-mono text-sm">
                        {tj.hinta !== undefined ? tj.hinta.toFixed(2) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-sm">
                        {tj.alvprosentti !== undefined ? `${tj.alvprosentti}%` : "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-500 text-xs">
                        {tj.yksikko ?? "—"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => aloitaMuokkaus(t)}
                            className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => void handlePoista(t)}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                            title="Delete"
                            disabled={poistaMutation.isPending}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
