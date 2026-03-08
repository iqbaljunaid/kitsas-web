/**
 * KumppaniSivu — kumppanien (asiakkaiden ja toimittajien) hallinta
 *
 * Välilehdet: All Partners | Customers | Suppliers
 * Toiminnot: luo uusi, muokkaa, poista (409-suoja)
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Plus, Pencil, Trash2, X, Check } from "lucide-react";
import {
  useKumppanit,
  useAsiakkaat,
  useToimittajat,
  useUusiKumppaniMutation,
  usePaivitaKumppaniMutation,
  usePoistaKumppaniMutation,
  type KumppaniData,
} from "../../api/kumppani.js";
import { ApiVirhe } from "../../api/client.js";

type AktiivinenTab = "kaikki" | "asiakkaat" | "toimittajat";

type KumppaniFormData = {
  nimi: string;
  alvtunnus: string;
  osoite: string;
  postinumero: string;
  kaupunki: string;
};

function parseOsoite(json?: string | null): {
  osoite?: string;
  postinumero?: string;
  kaupunki?: string;
} {
  try {
    return JSON.parse(json ?? "{}") as {
      osoite?: string;
      postinumero?: string;
      kaupunki?: string;
    };
  } catch {
    return {};
  }
}

function osoiteTeksti(k: KumppaniData): string {
  const addr = parseOsoite(k.json);
  return [addr.osoite, addr.postinumero, addr.kaupunki].filter(Boolean).join(", ");
}

const VALILEHDET: { avain: AktiivinenTab; otsikko: string }[] = [
  { avain: "kaikki", otsikko: "All Partners" },
  { avain: "asiakkaat", otsikko: "Customers" },
  { avain: "toimittajat", otsikko: "Suppliers" },
];

export function KumppaniSivu() {
  const [aktiivinen, setAktiivinen] = useState<AktiivinenTab>("kaikki");
  const [muokattava, setMuokattava] = useState<KumppaniData | null>(null);
  const [luoUusi, setLuoUusi] = useState(false);
  const [poistamisVirhe, setPoistamisVirhe] = useState<string | null>(null);

  const { data: kaikki, isLoading: lataakaikki } = useKumppanit();
  const { data: asiakkaat, isLoading: lataaAsiakkaat } = useAsiakkaat();
  const { data: toimittajat, isLoading: lataaToimittajat } = useToimittajat();

  const uusiMutation = useUusiKumppaniMutation();
  const paivitaMutation = usePaivitaKumppaniMutation();
  const poistaMutation = usePoistaKumppaniMutation();

  const { register, handleSubmit, reset, formState: { errors } } =
    useForm<KumppaniFormData>({
      defaultValues: { nimi: "", alvtunnus: "", osoite: "", postinumero: "", kaupunki: "" },
    });

  const aktiivinenData =
    aktiivinen === "kaikki" ? kaikki :
    aktiivinen === "asiakkaat" ? asiakkaat :
    toimittajat;

  const isLoading =
    aktiivinen === "kaikki" ? lataakaikki :
    aktiivinen === "asiakkaat" ? lataaAsiakkaat :
    lataaToimittajat;

  function aloitaLuonti() {
    setMuokattava(null);
    reset({ nimi: "", alvtunnus: "", osoite: "", postinumero: "", kaupunki: "" });
    setLuoUusi(true);
    setPoistamisVirhe(null);
  }

  function aloitaMuokkaus(k: KumppaniData) {
    const addr = parseOsoite(k.json);
    setMuokattava(k);
    setLuoUusi(false);
    reset({
      nimi: k.nimi,
      alvtunnus: k.alvtunnus ?? "",
      osoite: addr.osoite ?? "",
      postinumero: addr.postinumero ?? "",
      kaupunki: addr.kaupunki ?? "",
    });
    setPoistamisVirhe(null);
  }

  function peruuta() {
    setMuokattava(null);
    setLuoUusi(false);
  }

  const handleSave = handleSubmit(async (data) => {
    if (muokattava?.id) {
      await paivitaMutation.mutateAsync({ id: muokattava.id, data });
    } else {
      await uusiMutation.mutateAsync(data);
    }
    peruuta();
  });

  async function handlePoista(k: KumppaniData) {
    if (!k.id) return;
    if (!window.confirm(`Delete partner "${k.nimi}"?`)) return;
    setPoistamisVirhe(null);
    try {
      await poistaMutation.mutateAsync(k.id);
    } catch (err) {
      if (err instanceof ApiVirhe) {
        setPoistamisVirhe(err.message);
      }
    }
  }

  const isSaving = uusiMutation.isPending || paivitaMutation.isPending;
  const naytaLomake = luoUusi || muokattava !== null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Partners</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {aktiivinenData ? `${aktiivinenData.length} partner${aktiivinenData.length !== 1 ? "s" : ""}` : ""}
          </p>
        </div>
        <button
          onClick={aloitaLuonti}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New partner
        </button>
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
          </button>
        ))}
      </div>

      {/* Error banner */}
      {poistamisVirhe && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700 flex items-center justify-between">
          <span>{poistamisVirhe}</span>
          <button onClick={() => setPoistamisVirhe(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create / Edit form */}
      {naytaLomake && (
        <div className="bg-blue-50 border-b px-4 py-3">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            {muokattava ? "Edit partner" : "New partner"}
          </h3>
          <form onSubmit={(e) => { void handleSave(e); }}>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="col-span-2 md:col-span-1">
                <label htmlFor="kump-nimi" className="block text-xs text-gray-500 mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="kump-nimi"
                  {...register("nimi", { required: true })}
                  className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                    errors.nimi ? "border-red-400" : ""
                  }`}
                  placeholder="Company or person name"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">VAT number</label>
                <input
                  {...register("alvtunnus")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                  placeholder="FI12345678"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Street address</label>
                <input
                  {...register("osoite")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Postal code</label>
                <input
                  {...register("postinumero")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">City</label>
                <input
                  {...register("kaupunki")}
                  className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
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
              {(uusiMutation.error ?? paivitaMutation.error) && (
                <span className="text-sm text-red-600">
                  {(uusiMutation.error ?? paivitaMutation.error)?.message}
                </span>
              )}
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
                <th className="text-left px-3 py-2 font-medium text-gray-600 w-32">VAT number</th>
                <th className="text-left px-3 py-2 font-medium text-gray-600">Address</th>
                <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!aktiivinenData || aktiivinenData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center text-gray-400 py-8">
                    No partners
                  </td>
                </tr>
              ) : (
                aktiivinenData.map((k) => (
                  <tr
                    key={k.id}
                    className={`border-b hover:bg-gray-50 ${
                      muokattava?.id === k.id ? "bg-blue-50" : ""
                    }`}
                  >
                    <td className="px-3 py-2 font-medium">{k.nimi}</td>
                    <td className="px-3 py-2 text-gray-500 text-xs font-mono">
                      {k.alvtunnus ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-gray-500 text-xs">
                      {osoiteTeksti(k) || "—"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => aloitaMuokkaus(k)}
                          className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => void handlePoista(k)}
                          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          title="Delete"
                          disabled={poistaMutation.isPending}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
