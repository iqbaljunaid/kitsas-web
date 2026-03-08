/**
 * AdminSivu — järjestelmähallinnan pääsivu
 *
 * Välilehdet:
 *   1. Käyttäjät — CRUD-hallinta (luo, muokkaa, poista)
 *   2. Kirjanpidot — CRUD + käyttöoikeuksien hallinta
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2, X, Check, Users, Upload } from "lucide-react";
import {
  useKayttajat,
  useUusiKayttajaMutation,
  usePaivitaKayttajaMutation,
  usePoistaKayttajaMutation,
  useKirjanpidot,
  useUusiKirjanpitoMutation,
  usePaivitaKirjanpitoMutation,
  usePoistaKirjanpitoMutation,
  useKirjanpitoKayttajat,
  useLisaaKayttajaOikeusMutation,
  usePoistaKayttajaOikeusMutation,
  useImportKirjanpitoMutation,
  type KayttajaRivi,
  type KirjanpitoRivi,
  type KirjanpitoKayttaja,
} from "../../api/admin.js";
import { ApiVirhe } from "../../api/client.js";
import { api } from "../../api/client.js";
import { useAuthStore } from "../../stores/authStore.js";

type AktiivinenTab = "kayttajat" | "kirjanpidot";

type KayttajaFormData = {
  email: string;
  nimi: string;
  salasana: string;
  on_admin: boolean;
};

type KirjanpitoFormData = {
  nimi: string;
  tyyppi: "yritys" | "yhdistys" | "asoy" | "yksityistalous";
  alkaa: string;
  loppuu: string;
};

// Predefined permission roles
const ROOLIT = [
  { avain: "kirjanpitaja", otsikko: "Accountant (full access)", oikeudet: "33554431" },
  { avain: "laskuttaja",   otsikko: "Invoicer",                 oikeudet: "98416" },
  { avain: "katsoja",      otsikko: "Viewer (read-only)",        oikeudet: "1" },
] as const;

function rooliTeksti(oikeudet: string): string {
  const rooli = ROOLIT.find((r) => r.oikeudet === oikeudet);
  return rooli ? rooli.otsikko : `Custom (${oikeudet})`;
}

const VALILEHDET: { avain: AktiivinenTab; otsikko: string }[] = [
  { avain: "kayttajat", otsikko: "Users" },
  { avain: "kirjanpidot", otsikko: "Books" },
];

export function AdminSivu() {
  const [aktiivinen, setAktiivinen] = useState<AktiivinenTab>("kayttajat");
  const [muokattava, setMuokattava] = useState<KayttajaRivi | null>(null);
  const [luoUusi, setLuoUusi] = useState(false);
  const [poistamisVirhe, setPoistamisVirhe] = useState<string | null>(null);

  // Books tab state
  const [luoUusiKp, setLuoUusiKp] = useState(false);
  const [muokattavaKp, setMuokattavaKp] = useState<KirjanpitoRivi | null>(null);
  const [hallintaKp, setHallintaKp] = useState<KirjanpitoRivi | null>(null);
  const [kpVirhe, setKpVirhe] = useState<string | null>(null);
  const [lisaaKayttaja, setLisaaKayttaja] = useState(false);
  const [uusiKayttajaId, setUusiKayttajaId] = useState<string>("");
  const [uusiOikeudet, setUusiOikeudet] = useState<string>(ROOLIT[0].oikeudet);

  // Import .kitsas state
  const [importKp, setImportKp] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importTyyppi, setImportTyyppi] = useState("yritys");
  const [importVirhe, setImportVirhe] = useState<string | null>(null);
  const [importTulos, setImportTulos] = useState<{ nimi: string; tilasto: Record<string, number> } | null>(null);

  const { email: nykyinenEmail, asetaKirjanpito } = useAuthStore();
  const navigate = useNavigate();

  // Käyttäjädata
  const { data: kayttajat, isLoading: lataajat } = useKayttajat();
  const uusiMutation = useUusiKayttajaMutation();
  const paivitaMutation = usePaivitaKayttajaMutation();
  const poistaMutation = usePoistaKayttajaMutation();

  // Kirjanpidot
  const { data: kirjanpidot, isLoading: lataakp } = useKirjanpidot();
  const uusiKpMutation = useUusiKirjanpitoMutation();
  const paivitaKpMutation = usePaivitaKirjanpitoMutation();
  const poistaKpMutation = usePoistaKirjanpitoMutation();
  const importMutation = useImportKirjanpitoMutation();

  // Kirjanpidon käyttöoikeudet
  const { data: kpKayttajat, isLoading: lataakpk } = useKirjanpitoKayttajat(
    hallintaKp?.id ?? null
  );
  const lisaaOikeusMutation = useLisaaKayttajaOikeusMutation(hallintaKp?.id ?? "");
  const poistaOikeusMutation = usePoistaKayttajaOikeusMutation(hallintaKp?.id ?? "");

  // Book form
  const kpForm = useForm<KirjanpitoFormData>({
    defaultValues: {
      nimi: "",
      tyyppi: "yritys",
      alkaa: `${new Date().getFullYear()}-01-01`,
      loppuu: `${new Date().getFullYear()}-12-31`,
    },
  });

  const valitseMutation = useMutation({
    mutationFn: (bookId: string) => api.post<{ token: string }>(`/books/${bookId}/access`, {}),
    onSuccess: (data, bookId) => {
      asetaKirjanpito(bookId, data.token);
      void navigate("/kirjaus");
    },
  });

  const { register, handleSubmit, reset, formState: { errors } } =
    useForm<KayttajaFormData>({
      defaultValues: { email: "", nimi: "", salasana: "", on_admin: false },
    });

  function aloitaLuonti() {
    setMuokattava(null);
    reset({ email: "", nimi: "", salasana: "", on_admin: false });
    setLuoUusi(true);
    setPoistamisVirhe(null);
  }

  function aloitaMuokkaus(k: KayttajaRivi) {
    setMuokattava(k);
    setLuoUusi(false);
    reset({ email: k.email, nimi: k.nimi ?? "", salasana: "", on_admin: k.on_admin });
    setPoistamisVirhe(null);
  }

  function peruuta() {
    setMuokattava(null);
    setLuoUusi(false);
  }

  const handleSave = handleSubmit(async (data) => {
    if (muokattava) {
      await paivitaMutation.mutateAsync({
        id: muokattava.id,
        data: {
          email: data.email,
          nimi: data.nimi || undefined,
          salasana: data.salasana || undefined,
          on_admin: data.on_admin,
        },
      });
    } else {
      await uusiMutation.mutateAsync({
        email: data.email,
        nimi: data.nimi || undefined,
        salasana: data.salasana,
        on_admin: data.on_admin,
      });
    }
    peruuta();
  });

  async function handlePoista(k: KayttajaRivi) {
    if (!window.confirm(`Delete user "${k.email}"?`)) return;
    setPoistamisVirhe(null);
    try {
      await poistaMutation.mutateAsync(k.id);
    } catch (err) {
      if (err instanceof ApiVirhe) {
        setPoistamisVirhe(err.message);
      }
    }
  }

  // Books tab handlers
  function aloitaLuontiKp() {
    setMuokattavaKp(null);
    setHallintaKp(null);
    setLuoUusiKp(true);
    setKpVirhe(null);
    kpForm.reset({
      nimi: "",
      tyyppi: "yritys",
      alkaa: `${new Date().getFullYear()}-01-01`,
      loppuu: `${new Date().getFullYear()}-12-31`,
    });
  }

  function aloitaMuokkausKp(kp: KirjanpitoRivi) {
    setMuokattavaKp(kp);
    setLuoUusiKp(false);
    setHallintaKp(null);
    setKpVirhe(null);
    kpForm.reset({ nimi: kp.nimi, tyyppi: kp.tyyppi as KirjanpitoFormData["tyyppi"], alkaa: "", loppuu: "" });
  }

  function peruutaKp() {
    setLuoUusiKp(false);
    setMuokattavaKp(null);
  }

  const handleSaveKp = kpForm.handleSubmit(async (data) => {
    setKpVirhe(null);
    try {
      if (muokattavaKp) {
        await paivitaKpMutation.mutateAsync({ id: muokattavaKp.id, nimi: data.nimi });
      } else {
        await uusiKpMutation.mutateAsync(data);
      }
      peruutaKp();
    } catch (err) {
      setKpVirhe(err instanceof ApiVirhe ? err.message : "Save failed");
    }
  });

  async function handlePoistaKp(kp: KirjanpitoRivi) {
    if (!window.confirm(`Delete book "${kp.nimi}" and ALL its data? This cannot be undone.`)) return;
    setKpVirhe(null);
    try {
      await poistaKpMutation.mutateAsync(kp.id);
      if (hallintaKp?.id === kp.id) setHallintaKp(null);
    } catch (err) {
      setKpVirhe(err instanceof ApiVirhe ? err.message : "Delete failed");
    }
  }

  function toggleHallintaKp(kp: KirjanpitoRivi) {
    setHallintaKp((prev) => (prev?.id === kp.id ? null : kp));
    setLuoUusiKp(false);
    setMuokattavaKp(null);
    setLisaaKayttaja(false);
  }

  async function handleLisaaOikeus() {
    if (!uusiKayttajaId || !hallintaKp) return;
    await lisaaOikeusMutation.mutateAsync({
      kayttajaId: Number(uusiKayttajaId),
      oikeudet: uusiOikeudet,
    });
    setLisaaKayttaja(false);
    setUusiKayttajaId("");
    setUusiOikeudet(ROOLIT[0].oikeudet);
  }

  async function handleImport() {
    if (!importFile) return;
    setImportVirhe(null);
    setImportTulos(null);
    try {
      const tulos = await importMutation.mutateAsync({ file: importFile, tyyppi: importTyyppi });
      setImportTulos({ nimi: tulos.nimi, tilasto: tulos.tilasto });
      setImportFile(null);
    } catch (err) {
      setImportVirhe(err instanceof ApiVirhe ? err.message : "Import failed");
    }
  }

  const isSaving = uusiMutation.isPending || paivitaMutation.isPending;
  const naytaLomake = luoUusi || muokattava !== null;
  const isKpSaving = uusiKpMutation.isPending || paivitaKpMutation.isPending;
  const naytaKpLomake = luoUusiKp || muokattavaKp !== null;

  function tyyppiTeksti(tyyppi: string): string {
    switch (tyyppi) {
      case "yritys": return "Company";
      case "yhdistys": return "Association";
      case "asoy": return "Housing company";
      case "yksityistalous": return "Personal finance";
      default: return tyyppi;
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-kitsas-700">Admin</h2>
        {aktiivinen === "kayttajat" && (
          <button
            onClick={aloitaLuonti}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New user
          </button>
        )}
        {aktiivinen === "kirjanpidot" && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setImportKp((v) => !v);
                setLuoUusiKp(false);
                setMuokattavaKp(null);
                setImportVirhe(null);
                setImportTulos(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 border text-sm rounded text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import .kitsas
            </button>
            <button
              onClick={aloitaLuontiKp}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New book
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div role="tablist" className="bg-white border-b flex">
        {VALILEHDET.map((v) => (
          <button
            key={v.avain}
            role="tab"
            aria-selected={aktiivinen === v.avain}
            onClick={() => { setAktiivinen(v.avain); peruuta(); setPoistamisVirhe(null); }}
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

      {/* ── Tab 1: Käyttäjät ── */}
      {aktiivinen === "kayttajat" && (
        <div className="flex-1 overflow-auto">
          {/* Create / Edit form */}
          {naytaLomake && (
            <div className="bg-blue-50 border-b px-4 py-3">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                {muokattava ? "Edit user" : "New user"}
              </h3>
              <form onSubmit={(e) => { void handleSave(e); }}>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label htmlFor="admin-email" className="block text-xs text-gray-500 mb-1">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="admin-email"
                      {...register("email", { required: true })}
                      type="email"
                      className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                        errors.email ? "border-red-400" : ""
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Name</label>
                    <input
                      {...register("nimi")}
                      className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Password {!muokattava && <span className="text-red-500">*</span>}
                      {muokattava && <span className="text-gray-400">(leave blank to keep)</span>}
                    </label>
                    <input
                      {...register("salasana", { required: !muokattava })}
                      type="password"
                      autoComplete="new-password"
                      className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                        errors.salasana ? "border-red-400" : ""
                      }`}
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input
                      {...register("on_admin")}
                      type="checkbox"
                      id="on_admin"
                      className="w-4 h-4 accent-kitsas-600"
                    />
                    <label htmlFor="on_admin" className="text-sm text-gray-700">
                      System administrator
                    </label>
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

          {lataajat ? (
            <p className="text-gray-400 text-sm p-4">Loading...</p>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr className="border-b">
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Email</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 w-40">Name</th>
                  <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Admin</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!kayttajat || kayttajat.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-gray-400 py-8">
                      No users
                    </td>
                  </tr>
                ) : (
                  kayttajat.map((k) => (
                    <tr
                      key={k.id}
                      className={`border-b hover:bg-gray-50 ${
                        muokattava?.id === k.id ? "bg-blue-50" : ""
                      }`}
                    >
                      <td className="px-3 py-2 font-medium">{k.email}</td>
                      <td className="px-3 py-2 text-gray-600">{k.nimi ?? "—"}</td>
                      <td className="px-3 py-2 text-center">
                        {k.on_admin ? (
                          <span className="text-xs bg-kitsas-100 text-kitsas-700 px-1.5 py-0.5 rounded font-medium">
                            Admin
                          </span>
                        ) : (
                          "—"
                        )}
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
                            disabled={poistaMutation.isPending || k.email === nykyinenEmail}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                            title={k.email === nykyinenEmail ? "Cannot delete yourself" : "Delete"}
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
      )}

      {/* ── Tab 2: Kirjanpidot ── */}
      {aktiivinen === "kirjanpidot" && (
        <div className="flex-1 overflow-auto">
          {/* Book error banner */}
          {kpVirhe && (
            <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700 flex items-center justify-between">
              <span>{kpVirhe}</span>
              <button onClick={() => setKpVirhe(null)}><X className="w-4 h-4" /></button>
            </div>
          )}

          {/* Import .kitsas panel */}
          {importKp && (
            <div className="bg-amber-50 border-b px-4 py-3">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Import from .kitsas file</h3>

              {/* Success result */}
              {importTulos && (
                <div className="mb-3 bg-green-50 border border-green-200 rounded px-3 py-2 text-sm text-green-800">
                  <p className="font-medium">Imported: {importTulos.nimi}</p>
                  <p className="text-xs text-green-700 mt-1">
                    {importTulos.tilasto["tosite"] ?? 0} vouchers · {importTulos.tilasto["vienti"] ?? 0} entries · {importTulos.tilasto["tili"] ?? 0} accounts
                  </p>
                </div>
              )}

              {/* Error */}
              {importVirhe && (
                <p className="mb-3 text-sm text-red-600">{importVirhe}</p>
              )}

              <div className="flex items-end gap-3 flex-wrap">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">
                    .kitsas file <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="file"
                    accept=".kitsas"
                    onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                    className="text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Type</label>
                  <select
                    value={importTyyppi}
                    onChange={(e) => setImportTyyppi(e.target.value)}
                    className="text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                  >
                    <option value="yritys">Company</option>
                    <option value="yhdistys">Association</option>
                    <option value="asoy">Housing company</option>
                    <option value="yksityistalous">Personal finance</option>
                  </select>
                </div>
                <button
                  onClick={() => void handleImport()}
                  disabled={!importFile || importMutation.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {importMutation.isPending ? "Importing..." : "Import"}
                </button>
                <button
                  onClick={() => { setImportKp(false); setImportFile(null); setImportVirhe(null); setImportTulos(null); }}
                  className="px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Create / Edit book form */}
          {naytaKpLomake && (
            <div className="bg-blue-50 border-b px-4 py-3">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                {muokattavaKp ? "Edit book" : "New book"}
              </h3>
              <form onSubmit={(e) => { void handleSaveKp(e); }}>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      {...kpForm.register("nimi", { required: true })}
                      className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                        kpForm.formState.errors.nimi ? "border-red-400" : ""
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Type</label>
                    <select
                      {...kpForm.register("tyyppi")}
                      disabled={!!muokattavaKp}
                      className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 disabled:bg-gray-100"
                    >
                      <option value="yritys">Company</option>
                      <option value="yhdistys">Association</option>
                      <option value="asoy">Housing company</option>
                      <option value="yksityistalous">Personal finance</option>
                    </select>
                  </div>
                  {!muokattavaKp && (
                    <>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          Fiscal year start <span className="text-red-500">*</span>
                        </label>
                        <input
                          {...kpForm.register("alkaa", { required: !muokattavaKp })}
                          type="date"
                          className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          Fiscal year end <span className="text-red-500">*</span>
                        </label>
                        <input
                          {...kpForm.register("loppuu", { required: !muokattavaKp })}
                          type="date"
                          className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isKpSaving}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isKpSaving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={peruutaKp}
                    className="px-3 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {lataakp ? (
            <p className="text-gray-400 text-sm p-4">Loading...</p>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr className="border-b">
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Name</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 w-32">Type</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 font-mono w-72 hidden xl:table-cell">ID</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-36">Actions</th>
                </tr>
              </thead>
              <tbody>
                {!kirjanpidot || kirjanpidot.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-gray-400 py-8">
                      No books
                    </td>
                  </tr>
                ) : (
                  kirjanpidot.map((kp) => (
                    <>
                      <tr
                        key={kp.id}
                        className={`border-b hover:bg-gray-50 ${
                          hallintaKp?.id === kp.id ? "bg-blue-50" : ""
                        }`}
                      >
                        <td className="px-3 py-2 font-medium">{kp.nimi}</td>
                        <td className="px-3 py-2 text-gray-600">{tyyppiTeksti(kp.tyyppi)}</td>
                        <td className="px-3 py-2 text-gray-400 text-xs font-mono hidden xl:table-cell">{kp.id}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => valitseMutation.mutate(kp.id)}
                              disabled={valitseMutation.isPending}
                              className="px-2 py-1 text-xs bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
                              title="Open"
                            >
                              Open
                            </button>
                            <button
                              onClick={() => toggleHallintaKp(kp)}
                              className={`p-1 transition-colors ${
                                hallintaKp?.id === kp.id
                                  ? "text-kitsas-600"
                                  : "text-gray-400 hover:text-kitsas-600"
                              }`}
                              title="Manage users"
                            >
                              <Users className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => aloitaMuokkausKp(kp)}
                              className="p-1 text-gray-400 hover:text-kitsas-600 transition-colors"
                              title="Rename"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void handlePoistaKp(kp)}
                              disabled={poistaKpMutation.isPending}
                              className="p-1 text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* User rights panel for this book */}
                      {hallintaKp?.id === kp.id && (
                        <tr key={`${kp.id}-users`} className="border-b bg-blue-50">
                          <td colSpan={4} className="px-4 py-3">
                            <div className="text-xs font-medium text-gray-700 mb-2 flex items-center gap-2">
                              <Users className="w-3.5 h-3.5" />
                              User access — {kp.nimi}
                            </div>

                            {lataakpk ? (
                              <p className="text-xs text-gray-400">Loading...</p>
                            ) : (
                              <table className="w-full text-xs border-collapse mb-2">
                                <thead>
                                  <tr className="border-b border-blue-200">
                                    <th className="text-left py-1 pr-3 font-medium text-gray-600">User</th>
                                    <th className="text-left py-1 pr-3 font-medium text-gray-600 w-48">Role</th>
                                    <th className="w-6"></th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {!kpKayttajat || kpKayttajat.length === 0 ? (
                                    <tr>
                                      <td colSpan={3} className="text-gray-400 py-2">No users</td>
                                    </tr>
                                  ) : (
                                    (kpKayttajat as KirjanpitoKayttaja[]).map((u) => (
                                      <tr key={u.id} className="border-b border-blue-100">
                                        <td className="py-1 pr-3">{u.email}{u.nimi ? ` (${u.nimi})` : ""}</td>
                                        <td className="py-1 pr-3 text-gray-500">{rooliTeksti(u.oikeudet)}</td>
                                        <td className="py-1">
                                          <button
                                            onClick={() => void poistaOikeusMutation.mutateAsync(u.id)}
                                            disabled={poistaOikeusMutation.isPending}
                                            className="text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                                            title="Remove access"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            )}

                            {/* Add user */}
                            {lisaaKayttaja ? (
                              <div className="flex items-center gap-2 mt-1">
                                <select
                                  value={uusiKayttajaId}
                                  onChange={(e) => setUusiKayttajaId(e.target.value)}
                                  className="text-xs border rounded px-1.5 py-1 focus:outline-none"
                                >
                                  <option value="">Select user...</option>
                                  {(kayttajat ?? [])
                                    .filter((k) => !kpKayttajat?.some((u) => u.id === k.id))
                                    .map((k) => (
                                      <option key={k.id} value={k.id}>{k.email}</option>
                                    ))}
                                </select>
                                <select
                                  value={uusiOikeudet}
                                  onChange={(e) => setUusiOikeudet(e.target.value)}
                                  className="text-xs border rounded px-1.5 py-1 focus:outline-none"
                                >
                                  {ROOLIT.map((r) => (
                                    <option key={r.avain} value={r.oikeudet}>{r.otsikko}</option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => void handleLisaaOikeus()}
                                  disabled={!uusiKayttajaId || lisaaOikeusMutation.isPending}
                                  className="text-xs px-2 py-1 bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
                                >
                                  Add
                                </button>
                                <button
                                  onClick={() => { setLisaaKayttaja(false); setUusiKayttajaId(""); }}
                                  className="text-xs px-2 py-1 border rounded text-gray-500 hover:bg-gray-100"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setLisaaKayttaja(true)}
                                className="text-xs flex items-center gap-1 text-kitsas-600 hover:text-kitsas-700"
                              >
                                <Plus className="w-3 h-3" /> Add user
                              </button>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
