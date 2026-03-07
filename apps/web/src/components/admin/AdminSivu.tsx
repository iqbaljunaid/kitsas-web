/**
 * AdminSivu — järjestelmähallinnan pääsivu
 *
 * Välilehdet:
 *   1. Käyttäjät — CRUD-hallinta (luo, muokkaa, poista)
 *   2. Kirjanpidot — lista kaikista kirjanpidoista, avaa-nappi
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2, X, Check } from "lucide-react";
import {
  useKayttajat,
  useUusiKayttajaMutation,
  usePaivitaKayttajaMutation,
  usePoistaKayttajaMutation,
  type KayttajaRivi,
} from "../../api/admin.js";
import { api } from "../../api/client.js";
import { ApiVirhe } from "../../api/client.js";
import { useAuthStore } from "../../stores/authStore.js";

type AktiivinenTab = "kayttajat" | "kirjanpidot";

type KayttajaFormData = {
  email: string;
  nimi: string;
  salasana: string;
  on_admin: boolean;
};

interface KirjanpitoRivi {
  id: string;
  nimi: string;
  tyyppi: string;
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

  const { email: nykyinenEmail, asetaKirjanpito } = useAuthStore();
  const navigate = useNavigate();

  // Käyttäjädata
  const { data: kayttajat, isLoading: lataajat } = useKayttajat();
  const uusiMutation = useUusiKayttajaMutation();
  const paivitaMutation = usePaivitaKayttajaMutation();
  const poistaMutation = usePoistaKayttajaMutation();

  // Kirjanpidot (admin näkee kaikki)
  const { data: kirjanpidot, isLoading: lataakp } = useQuery({
    queryKey: ["admin", "kirjanpidot"],
    queryFn: () => api.get<KirjanpitoRivi[]>("/books"),
    enabled: aktiivinen === "kirjanpidot",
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

  const isSaving = uusiMutation.isPending || paivitaMutation.isPending;
  const naytaLomake = luoUusi || muokattava !== null;

  function tyyppiTeksti(tyyppi: string): string {
    if (tyyppi === "yritys") return "Company";
    if (tyyppi === "yhdistys") return "Association";
    return "Housing company";
  }

  return (
    <div className="flex flex-col h-screen">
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
      </div>

      {/* Tabs */}
      <div className="bg-white border-b flex">
        {VALILEHDET.map((v) => (
          <button
            key={v.avain}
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
                    <label className="block text-xs text-gray-500 mb-1">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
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
          {lataakp ? (
            <p className="text-gray-400 text-sm p-4">Loading...</p>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr className="border-b">
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Name</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Type</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 font-mono w-80">ID</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">Action</th>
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
                    <tr key={kp.id} className="border-b hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium">{kp.nimi}</td>
                      <td className="px-3 py-2 text-gray-600">{tyyppiTeksti(kp.tyyppi)}</td>
                      <td className="px-3 py-2 text-gray-400 text-xs font-mono">{kp.id}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => valitseMutation.mutate(kp.id)}
                          disabled={valitseMutation.isPending}
                          className="px-2.5 py-1 text-xs bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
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
