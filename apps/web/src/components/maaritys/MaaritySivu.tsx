/**
 * MaaritySivu — kirjanpidon asetukset
 *
 * Välilehdet:
 *   Yritystiedot — yrityksen nimi, Y-tunnus, osoite, ALV-tunnus
 *   Tilikartta   — tililuettelo (näytä / muokkaa)
 *   Tilikaudet   — tilikausien hallinta + uusi tilikausi
 *   Tilinpäätös  — tilikauden lukitseminen + tilinpäätösvelho
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTulkki } from "../../i18n/useTulkki.js";
import { useKieliStore } from "../../stores/kieliStore.js";
import { Save, Plus, Lock, Unlock, ChevronRight, X, Pencil, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { KitsasTuontiPaneeli } from "./KitsasTuontiPaneeli.js";
import { ApiVirhe } from "../../api/client.js";
import {
  useAsetukset,
  useTallennaAsetusMutation,
  useTilikartta,
  useUusiTiliMutation,
  usePaivitaTiliMutation,
  usePoistaTiliMutation,
  useTilikausiLista,
  useLisaaTilikausiMutation,
  useTilinpaatokset,
  useLukitseTilikausiMutation,
  useAvaaTilikausiMutation,
  useTilinpaatosLaskelma,
  useSuljeTilitMutation,
  type TiliInfo,
  type TilinpaatosLaskelma,
} from "../../api/maaritys.js";

type Valilehti = "yritys" | "tilikartta" | "tilikaudet" | "tilinpaatos" | "tuonti";

/** Muotoile senttimäärä euroiksi suomalaisella lokaalilla */
function formatoiSumma(sentit: number): string {
  return new Intl.NumberFormat("fi-FI", {
    style: "currency",
    currency: "EUR",
  }).format(sentit / 100);
}

export function MaaritySivu() {
  const [valilehti, setValilehti] = useState<Valilehti>("yritys");
  const { t } = useTulkki();
  const kieli = useKieliStore((s) => s.kieli);
  const asetaKieli = useKieliStore((s) => s.asetaKieli);

  const tabs: { id: Valilehti; label: string }[] = [
    { id: "yritys",      label: t("Yritystiedot") },
    { id: "tilikartta",  label: t("Tilikartta") },
    { id: "tilikaudet",  label: t("Tilikaudet") },
    { id: "tilinpaatos", label: t("Tilinpäätös") },
    { id: "tuonti",      label: t("Tuonti") },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center">
        <h2 className="text-lg font-semibold">{t("Asetukset")}</h2>
        <div className="ml-auto flex items-center gap-1">
          {(["en", "sv", "fi"] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => asetaKieli(lang)}
              className={`px-2.5 py-1 text-xs rounded font-medium uppercase transition-colors ${
                kieli === lang
                  ? "bg-kitsas-600 text-white"
                  : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
              }`}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Välilehdet */}
      <div className="bg-white border-b">
        <div role="tablist" className="flex px-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={valilehti === tab.id}
              onClick={() => setValilehti(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                valilehti === tab.id
                  ? "border-kitsas-600 text-kitsas-700"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sisältö */}
      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-2xl mx-auto">
          {valilehti === "yritys" && <YritystiedotTab />}
          {valilehti === "tilikartta" && <TilikarttaTab />}
          {valilehti === "tilikaudet" && <TilikausiTab />}
          {valilehti === "tilinpaatos" && <TilinpaatosTab />}
          {valilehti === "tuonti" && <KitsasTuontiPaneeli />}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Yritystiedot-välilehti
// ---------------------------------------------------------------------------

const YRITYS_ASETUKSET: { avain: string; label: string; placeholder?: string }[] = [
  { avain: "nimi", label: "Company name", placeholder: "Yritys Oy" },
  { avain: "ytunnus", label: "Business ID (Y-tunnus)", placeholder: "1234567-8" },
  { avain: "alvtunnus", label: "VAT number", placeholder: "FI12345678" },
  { avain: "osoite", label: "Street address" },
  { avain: "postinumero", label: "Post code", placeholder: "00100" },
  { avain: "kaupunki", label: "City", placeholder: "Helsinki" },
  { avain: "maa", label: "Country", placeholder: "FI" },
  { avain: "puhelin", label: "Phone" },
  { avain: "email", label: "Email" },
  { avain: "www", label: "Website" },
  { avain: "iban", label: "Bank account (IBAN)", placeholder: "FI12 3456 7890 1234 56" },
  { avain: "bic", label: "BIC/SWIFT" },
  { avain: "laskuviesti", label: "Invoice message" },
  { avain: "maksuaika", label: "Payment terms (days)", placeholder: "14" },
];

function YritystiedotTab() {
  const { data: asetukset, isLoading } = useAsetukset();
  const tallennaMutation = useTallennaAsetusMutation();
  const [muokattu, setMuokattu] = useState<Record<string, string>>({});
  const [viesti, setViesti] = useState<string | null>(null);

  const arvo = (avain: string) =>
    muokattu[avain] ?? asetukset?.[avain] ?? "";

  const handleMuutos = (avain: string, uusiArvo: string) => {
    setMuokattu((prev) => ({ ...prev, [avain]: uusiArvo }));
    setViesti(null);
  };

  const handleTallenna = async () => {
    for (const [avain, arvoStr] of Object.entries(muokattu)) {
      await tallennaMutation.mutateAsync({ avain, arvo: arvoStr });
    }
    setMuokattu({});
    setViesti("Settings saved.");
  };

  if (isLoading) {
    return <p className="text-gray-400 text-sm">Loading...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-gray-50 border-b">
          <span className="text-sm font-medium text-gray-700">Company information</span>
        </div>
        <div className="p-4 grid gap-3">
          {YRITYS_ASETUKSET.map(({ avain, label, placeholder }) => (
            <div key={avain} className="grid grid-cols-3 items-center gap-3">
              <label className="text-sm text-gray-600">{label}</label>
              <input
                type="text"
                value={arvo(avain) as string}
                placeholder={placeholder}
                onChange={(e) => handleMuutos(avain, e.target.value)}
                className="col-span-2 text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>
          ))}
        </div>
        <div className="px-4 py-3 border-t flex items-center justify-between">
          {viesti && (
            <span className="text-sm text-green-600">{viesti}</span>
          )}
          <div className="ml-auto">
            <button
              onClick={() => void handleTallenna()}
              disabled={tallennaMutation.isPending || Object.keys(muokattu).length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tilikartta-välilehti
// ---------------------------------------------------------------------------

type TiliFormData = {
  numero: string;
  tyyppi: string;
  nimiFi: string;
  nimiSv: string;
  nimiEn: string;
  iban: string;
};

function parseNimi(json?: string | null): { fi?: string; sv?: string; en?: string } {
  try {
    const parsed = json ? (JSON.parse(json) as Record<string, unknown>) : {};
    return (parsed.nimi as { fi?: string; sv?: string; en?: string }) ?? {};
  } catch {
    return {};
  }
}

function TilikarttaTab() {
  const { data, isLoading } = useTilikartta();
  const uusiMutation = useUusiTiliMutation();
  const paivitaMutation = usePaivitaTiliMutation();
  const poistaMutation = usePoistaTiliMutation();

  const [muokattava, setMuokattava] = useState<number | null>(null);
  const [luoUusi, setLuoUusi] = useState(false);
  const [haku, setHaku] = useState("");
  const [poistamisVirhe, setPoistamisVirhe] = useState<string | null>(null);

  const { register, handleSubmit, reset } = useForm<TiliFormData>({
    defaultValues: { numero: "", tyyppi: "", nimiFi: "", nimiSv: "", nimiEn: "", iban: "" },
  });

  const tilit = data?.tilit ?? [];
  const hakuLower = haku.toLowerCase();
  const suodatetut = tilit.filter((t) => {
    if (!haku) return true;
    const nimi = parseNimi(t.json);
    const nimiTeksti = [nimi.fi, nimi.en, nimi.sv].filter(Boolean).join(" ").toLowerCase();
    return t.numero.toString().includes(haku) || nimiTeksti.includes(hakuLower);
  });

  const aloitaMuokkaus = (t: TiliInfo) => {
    const nimi = parseNimi(t.json);
    reset({
      numero: t.numero.toString(),
      tyyppi: t.tyyppi,
      nimiFi: nimi.fi ?? "",
      nimiSv: nimi.sv ?? "",
      nimiEn: nimi.en ?? "",
      iban: t.iban ?? "",
    });
    setMuokattava(t.numero);
    setLuoUusi(false);
    setPoistamisVirhe(null);
  };

  const aloitaUusi = () => {
    reset({ numero: "", tyyppi: "", nimiFi: "", nimiSv: "", nimiEn: "", iban: "" });
    setLuoUusi(true);
    setMuokattava(null);
    setPoistamisVirhe(null);
  };

  const peruuta = () => {
    setMuokattava(null);
    setLuoUusi(false);
    reset({ numero: "", tyyppi: "", nimiFi: "", nimiSv: "", nimiEn: "", iban: "" });
  };

  const onSubmit = handleSubmit(async (formData: TiliFormData) => {
    const nimiObj = {
      fi: formData.nimiFi || undefined,
      sv: formData.nimiSv || undefined,
      en: formData.nimiEn || undefined,
    };
    if (muokattava !== null) {
      await paivitaMutation.mutateAsync({
        numero: muokattava,
        data: {
          tyyppi: formData.tyyppi || undefined,
          iban: formData.iban || undefined,
          nimi: nimiObj,
        },
      });
    } else {
      await uusiMutation.mutateAsync({
        numero: parseInt(formData.numero, 10),
        tyyppi: formData.tyyppi,
        nimi: nimiObj,
        iban: formData.iban || undefined,
      });
    }
    peruuta();
  });

  const handlePoista = async (numero: number) => {
    setPoistamisVirhe(null);
    try {
      await poistaMutation.mutateAsync(numero);
      if (muokattava === numero) peruuta();
    } catch (e) {
      if (e instanceof ApiVirhe && e.statusCode === 409) {
        setPoistamisVirhe(
          "Account is in use in accounting entries and cannot be deleted."
        );
      } else {
        setPoistamisVirhe("Failed to delete account.");
      }
    }
  };

  if (isLoading) {
    return <p className="text-gray-400 text-sm">Loading...</p>;
  }

  const naytaLomake = luoUusi || muokattava !== null;

  return (
    <div className="bg-white border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-gray-50 border-b flex items-center gap-3">
        <span className="text-sm font-medium text-gray-700 mr-auto">
          Chart of accounts
        </span>
        <input
          type="text"
          placeholder="Search..."
          value={haku}
          onChange={(e) => setHaku(e.target.value)}
          className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500 w-40"
        />
        <button
          onClick={aloitaUusi}
          className="flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New account
        </button>
      </div>

      {/* Error banner */}
      {poistamisVirhe && (
        <div className="px-4 py-2 border-b bg-red-50 flex items-center justify-between gap-2">
          <span className="text-sm text-red-700">{poistamisVirhe}</span>
          <button
            onClick={() => setPoistamisVirhe(null)}
            className="text-red-400 hover:text-red-600 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Inline form */}
      {naytaLomake && (
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="px-4 py-3 border-b bg-blue-50/50"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <input
              {...register("numero")}
              type="number"
              placeholder="Number"
              disabled={muokattava !== null}
              className="text-sm border rounded px-2 py-1 w-20 focus:outline-none focus:ring-1 focus:ring-kitsas-500 disabled:bg-gray-100"
            />
            <input
              {...register("tyyppi")}
              type="text"
              placeholder="Type"
              className="text-sm border rounded px-2 py-1 w-16 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
            <input
              {...register("nimiFi")}
              type="text"
              placeholder="Name (fi)"
              className="text-sm border rounded px-2 py-1 flex-1 min-w-[8rem] focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
            <input
              {...register("nimiEn")}
              type="text"
              placeholder="Name (en)"
              className="text-sm border rounded px-2 py-1 flex-1 min-w-[8rem] focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
            <input
              {...register("nimiSv")}
              type="text"
              placeholder="Name (sv)"
              className="text-sm border rounded px-2 py-1 flex-1 min-w-[8rem] focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
            <input
              {...register("iban")}
              type="text"
              placeholder="IBAN"
              className="text-sm border rounded px-2 py-1 w-40 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
            <button
              type="submit"
              disabled={uusiMutation.isPending || paivitaMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={peruuta}
              className="flex items-center gap-1 px-2 py-1.5 text-sm text-gray-500 hover:text-gray-700"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="overflow-auto max-h-[600px]">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b sticky top-0">
            <tr>
              <th className="text-left px-4 py-2 font-medium text-gray-600 w-20">
                Number
              </th>
              <th className="text-left px-4 py-2 font-medium text-gray-600">
                Name
              </th>
              <th className="text-left px-4 py-2 font-medium text-gray-600 w-16">
                Type
              </th>
              <th className="text-left px-4 py-2 font-medium text-gray-600 w-28">
                IBAN
              </th>
              <th className="w-16" />
            </tr>
          </thead>
          <tbody>
            {suodatetut.map((t) => {
              const nimi = parseNimi(t.json);
              const nimiTeksti = nimi.fi ?? nimi.en ?? "";
              const onMuokattava = muokattava === t.numero;
              return (
                <tr
                  key={t.numero}
                  className={`border-b ${
                    onMuokattava ? "bg-blue-50" : "hover:bg-gray-50"
                  }`}
                >
                  <td className="px-4 py-1.5 font-mono text-gray-600">
                    {t.numero}
                  </td>
                  <td className="px-4 py-1.5">
                    {nimiTeksti || (
                      <span className="text-gray-400 italic">—</span>
                    )}
                  </td>
                  <td className="px-4 py-1.5 text-gray-500 text-xs font-mono">
                    {t.tyyppi}
                  </td>
                  <td className="px-4 py-1.5 text-gray-500 text-xs font-mono">
                    {t.iban ?? ""}
                  </td>
                  <td className="px-4 py-1.5">
                    <div className="flex items-center gap-1.5 justify-end">
                      <button
                        onClick={() => aloitaMuokkaus(t)}
                        className="text-gray-400 hover:text-kitsas-600 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void handlePoista(t.numero)}
                        className="text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {suodatetut.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-4 text-center text-gray-400 text-sm"
                >
                  {haku ? "No accounts match your search." : "No accounts."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tilikaudet-välilehti
// ---------------------------------------------------------------------------

function TilikausiTab() {
  const { data: kaudet, isLoading } = useTilikausiLista();
  const lisaaMutation = useLisaaTilikausiMutation();
  const [naytaLomake, setNaytaLomake] = useState(false);
  const [uusiAlkaa, setUusiAlkaa] = useState("");
  const [uusiLoppuu, setUusiLoppuu] = useState("");
  const [virhe, setVirhe] = useState<string | null>(null);

  const handleLisaa = async () => {
    if (!uusiAlkaa || !uusiLoppuu) {
      setVirhe("Both dates are required.");
      return;
    }
    if (uusiAlkaa >= uusiLoppuu) {
      setVirhe("End date must be after start date.");
      return;
    }
    await lisaaMutation.mutateAsync({ alkaa: uusiAlkaa, loppuu: uusiLoppuu });
    setNaytaLomake(false);
    setUusiAlkaa("");
    setUusiLoppuu("");
    setVirhe(null);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Fiscal years</span>
          <button
            onClick={() => setNaytaLomake(!naytaLomake)}
            className="flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        {naytaLomake && (
          <div className="px-4 py-3 border-b bg-blue-50/50">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-gray-500">Start date</label>
                <input
                  type="date"
                  value={uusiAlkaa}
                  onChange={(e) => setUusiAlkaa(e.target.value)}
                  className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-gray-500">End date</label>
                <input
                  type="date"
                  value={uusiLoppuu}
                  onChange={(e) => setUusiLoppuu(e.target.value)}
                  className="text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                />
              </div>
              <button
                onClick={() => void handleLisaa()}
                disabled={lisaaMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            {virhe && <p className="text-xs text-red-500 mt-1">{virhe}</p>}
          </div>
        )}

        {isLoading && (
          <p className="text-gray-400 text-sm px-4 py-3">Loading...</p>
        )}

        {!isLoading && kaudet?.length === 0 && (
          <p className="text-gray-400 text-sm px-4 py-3">No fiscal years defined.</p>
        )}

        {kaudet && kaudet.length > 0 && (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-gray-600">Start</th>
                <th className="text-left px-4 py-2 font-medium text-gray-600">End</th>
              </tr>
            </thead>
            <tbody>
              {kaudet.map((k) => (
                <tr key={k.alkaa} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono">{k.alkaa}</td>
                  <td className="px-4 py-2 font-mono">{k.loppuu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tilinpäätös-välilehti
// ---------------------------------------------------------------------------

function TilinpaatosTab() {
  const { data: paatokset, isLoading } = useTilinpaatokset();
  const lukisteMutation = useLukitseTilikausiMutation();
  const avaaMutation = useAvaaTilikausiMutation();
  const [viesti, setViesti] = useState<string | null>(null);
  const [wizardTilikausi, setWizardTilikausi] = useState<string | null>(null);

  const handleLukitse = async (tilikausiAlkaa: string) => {
    if (!confirm(`Lock fiscal year ${tilikausiAlkaa}? Entries cannot be edited after locking.`))
      return;
    const tulos = await lukisteMutation.mutateAsync(tilikausiAlkaa);
    setViesti((tulos as { viesti?: string }).viesti ?? "Locked");
  };

  const handleAvaa = async (tilikausiAlkaa: string) => {
    if (!confirm(`Unlock fiscal year ${tilikausiAlkaa}?`)) return;
    const tulos = await avaaMutation.mutateAsync(tilikausiAlkaa);
    setViesti((tulos as { viesti?: string }).viesti ?? "Unlocked");
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700">
        Locking a fiscal year prevents any further changes to its accounting entries.
        This is a reversible action (admin only).
      </div>

      {viesti && (
        <div className="bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-700">
          {viesti}
        </div>
      )}

      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-gray-50 border-b">
          <span className="text-sm font-medium text-gray-700">Financial closing</span>
        </div>

        {isLoading && (
          <p className="text-gray-400 text-sm px-4 py-3">Loading...</p>
        )}

        {!isLoading && (!paatokset || paatokset.length === 0) && (
          <p className="text-gray-400 text-sm px-4 py-3">
            No fiscal years. Add a fiscal year in the Fiscal years tab.
          </p>
        )}

        {paatokset && paatokset.length > 0 && (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-gray-600">Period</th>
                <th className="text-left px-4 py-2 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-2 font-medium text-gray-600">Closed on</th>
                <th className="text-right px-4 py-2 font-medium text-gray-600">Action</th>
              </tr>
            </thead>
            <tbody>
              {paatokset.map((p) => (
                <tr key={p.alkaa} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2.5 font-mono text-sm">
                    {p.alkaa} — {p.loppuu}
                  </td>
                  <td className="px-4 py-2.5">
                    {p.lukittu ? (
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
                    {p.paatospvm ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {p.lukittu ? (
                      <button
                        onClick={() => void handleAvaa(p.alkaa)}
                        disabled={avaaMutation.isPending}
                        className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-yellow-600 transition-colors disabled:opacity-40"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unlock
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => void handleLukitse(p.alkaa)}
                          disabled={lukisteMutation.isPending}
                          className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Lock
                        </button>
                        <button
                          onClick={() =>
                            setWizardTilikausi(
                              wizardTilikausi === p.alkaa ? null : p.alkaa
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700 transition-colors font-medium"
                        >
                          Close year
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {wizardTilikausi && (
          <TilinpaatosWizard
            tilikausi={wizardTilikausi}
            onClose={() => setWizardTilikausi(null)}
          />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tilinpäätösvelho (wizard)
// ---------------------------------------------------------------------------

function TilinpaatosWizard({
  tilikausi,
  onClose,
}: {
  tilikausi: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { data: laskelma, isLoading, error } = useTilinpaatosLaskelma(tilikausi);
  const suljeMutation = useSuljeTilitMutation();
  const [tositeId, setTositeId] = useState<number | null>(null);

  const handleSulje = async () => {
    const tulos = await suljeMutation.mutateAsync(tilikausi);
    setTositeId((tulos as { tositeId: number }).tositeId);
  };

  const otsikko = laskelma
    ? `Closing: ${laskelma.alkupvm} — ${laskelma.loppupvm}`
    : `Closing: ${tilikausi}`;

  return (
    <div className="border-t bg-slate-50">
      {/* Wizard-otsikko */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-100">
        <span className="text-sm font-medium text-gray-700">{otsikko}</span>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-4">
        {isLoading && (
          <p className="text-sm text-gray-400">Loading P/L summary...</p>
        )}

        {error && (
          <p className="text-sm text-red-500">
            Error loading data. Please try again.
          </p>
        )}

        {laskelma && !tositeId && (
          <LaskelmaPanel laskelma={laskelma} onSulje={() => void handleSulje()} isPending={suljeMutation.isPending} />
        )}

        {tositeId && (
          <div className="space-y-3">
            <p className="text-sm text-green-700 font-medium">
              Closing voucher created (Voucher #{tositeId})
            </p>
            <button
              onClick={() => navigate(`/kirjaus/${tositeId}`)}
              className="text-sm text-kitsas-600 hover:text-kitsas-700 underline transition-colors"
            >
              View voucher →
            </button>
            <p className="text-sm text-gray-500">
              You can now lock this fiscal year if desired.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function LaskelmaPanel({
  laskelma,
  onSulje,
  isPending,
}: {
  laskelma: TilinpaatosLaskelma;
  onSulje: () => void;
  isPending: boolean;
}) {
  const tulosPositiivinen = laskelma.tulos >= 0;

  return (
    <div className="space-y-4">
      {/* Tuotot */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
          Income
        </p>
        {laskelma.tuotot.length === 0 ? (
          <p className="text-xs text-gray-400 pl-2">No income entries</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {laskelma.tuotot.map((r) => (
                <tr key={r.tili} className="border-b border-gray-100">
                  <td className="py-0.5 font-mono text-gray-500 text-xs w-14">{r.tili}</td>
                  <td className="py-0.5 text-gray-700">{r.nimi || "—"}</td>
                  <td className="py-0.5 text-right font-mono text-gray-700">
                    {formatoiSumma(r.saldo)}
                  </td>
                </tr>
              ))}
              <tr className="font-medium">
                <td colSpan={2} className="pt-1 text-xs text-gray-600">
                  Total income
                </td>
                <td className="pt-1 text-right font-mono text-gray-800">
                  {formatoiSumma(laskelma.tuototYht)}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Kulut */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
          Expenses
        </p>
        {laskelma.kulut.length === 0 ? (
          <p className="text-xs text-gray-400 pl-2">No expense entries</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {laskelma.kulut.map((r) => (
                <tr key={r.tili} className="border-b border-gray-100">
                  <td className="py-0.5 font-mono text-gray-500 text-xs w-14">{r.tili}</td>
                  <td className="py-0.5 text-gray-700">{r.nimi || "—"}</td>
                  <td className="py-0.5 text-right font-mono text-gray-700">
                    {formatoiSumma(r.saldo)}
                  </td>
                </tr>
              ))}
              <tr className="font-medium">
                <td colSpan={2} className="pt-1 text-xs text-gray-600">
                  Total expenses
                </td>
                <td className="pt-1 text-right font-mono text-gray-800">
                  {formatoiSumma(laskelma.kulutYht)}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Tulos */}
      <div className="border-t pt-3">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-gray-700">
            Net result ({tulosPositiivinen ? "profit" : "loss"})
          </span>
          <span
            className={`font-mono font-semibold ${
              tulosPositiivinen ? "text-green-700" : "text-red-700"
            }`}
          >
            {formatoiSumma(Math.abs(laskelma.tulos))}
          </span>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {tulosPositiivinen
            ? `→ Account 2251 kredit ${formatoiSumma(laskelma.tulos)}`
            : `→ Account 2251 debet ${formatoiSumma(Math.abs(laskelma.tulos))}`}
        </p>
      </div>

      {/* Ei voida sulkea */}
      {!laskelma.voiSulkea && (
        <div className="bg-amber-50 border border-amber-200 rounded px-3 py-2 text-xs text-amber-700">
          This fiscal year is already closed or locked. Cannot generate another closing voucher.
        </div>
      )}

      {/* Ei kirjauksia */}
      {laskelma.tuotot.length === 0 && laskelma.kulut.length === 0 && (
        <div className="bg-gray-50 border rounded px-3 py-2 text-xs text-gray-500">
          No income or expense entries found for this period.
        </div>
      )}

      <button
        onClick={onSulje}
        disabled={
          !laskelma.voiSulkea ||
          isPending ||
          (laskelma.tuotot.length === 0 && laskelma.kulut.length === 0)
        }
        className="flex items-center gap-1.5 px-4 py-2 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
      >
        {isPending ? "Generating..." : "Generate closing voucher"}
      </button>
    </div>
  );
}
