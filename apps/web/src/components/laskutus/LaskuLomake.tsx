/**
 * LaskuLomake — myyntilaskun luonti- ja muokkauslomake
 *
 * Kentät: asiakas, laskupvm, erapvm, viite, otsikko, laskurivit
 * Toiminnot: tallenna luonnos, merkitse valmiiksi, tallenna ja lähetä
 */
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm, useFieldArray } from "react-hook-form";
import { Plus, Trash2, ChevronLeft, Download, FileText } from "lucide-react";
import {
  useMyyntilasku,
  useUusiLaskuMutation,
  usePaivitaLaskuMutation,
  useLahetaLaskuMutation,
  finvoiceUrl,
  laskuPdfUrl,
  type LaskuData,
  type LaskuRivi,
} from "../../api/laskutus.js";
import { TositeTila } from "@kitsas/domain";
import { useAuthStore } from "../../stores/authStore.js";
import { api } from "../../api/client.js";
import { KumppaniHaku } from "../shared/KumppaniHaku.js";
import { useTuotteet, parseTuoteJson } from "../../api/tuotteet.js";

const ALV_VAIHTOEHDOT = [0, 10, 14, 24, 25.5];

type FormData = {
  laskupvm: string;
  erapvm: string;
  otsikko: string;
  viite: string;
  kumppaniId: string;
  rivit: { selite: string; myyntikpl: string; ahinta: string; alvprosentti: string; tuote?: number }[];
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function dueDate(days = 14): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function laskeYhteensa(rivit: { myyntikpl: string; ahinta: string; alvprosentti: string }[]) {
  let netto = 0;
  let alv = 0;
  for (const r of rivit) {
    const kpl = parseFloat(r.myyntikpl) || 0;
    const hinta = parseFloat(r.ahinta) || 0;
    const alvp = parseFloat(r.alvprosentti) || 0;
    const rNetto = kpl * hinta;
    netto += rNetto;
    alv += rNetto * (alvp / 100);
  }
  return { netto, alv, brutto: netto + alv };
}

export function LaskuLomake() {
  const { id: idParam } = useParams<{ id?: string }>();
  const id = idParam ? parseInt(idParam, 10) : undefined;
  const navigate = useNavigate();
  const bookId = useAuthStore((s) => s.bookId) ?? "";

  const { data: olemassa, isLoading } = useMyyntilasku(id);
  const { data: tuotteet = [] } = useTuotteet();
  const uusiMutation = useUusiLaskuMutation();
  const paivitaMutation = usePaivitaLaskuMutation();
  const lahetaMutation = useLahetaLaskuMutation();

  const { register, control, handleSubmit, watch, setValue, reset } =
    useForm<FormData>({
      defaultValues: {
        laskupvm: today(),
        erapvm: dueDate(14),
        otsikko: "",
        viite: "",
        kumppaniId: "",
        rivit: [{ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" }],
      },
    });

  const { fields, append, remove } = useFieldArray({ control, name: "rivit" });

  // Load existing invoice into form
  useEffect(() => {
    if (olemassa) {
      reset({
        laskupvm: olemassa.laskupvm ?? olemassa.pvm ?? today(),
        erapvm: olemassa.erapvm ?? dueDate(14),
        otsikko: olemassa.otsikko ?? "",
        viite: olemassa.viite ?? "",
        kumppaniId: olemassa.kumppani ? String(olemassa.kumppani) : "",
        rivit:
          olemassa.rivit?.length
            ? olemassa.rivit.map((r: LaskuRivi) => ({
                selite: r.selite ?? "",
                myyntikpl: String(r.myyntikpl ?? 1),
                ahinta: String(r.ahinta ?? 0),
                alvprosentti: String(r.alvprosentti ?? 24),
                tuote: r.tuote,
              }))
            : [{ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" }],
      });
    }
  }, [olemassa, reset]);

  const rivitWatched = watch("rivit");
  const yhteensa = laskeYhteensa(rivitWatched);

  const muodostaDatan = (data: FormData, tila: number): LaskuData => ({
    laskupvm: data.laskupvm,
    pvm: data.laskupvm,
    erapvm: data.erapvm,
    otsikko: data.otsikko || undefined,
    viite: data.viite || undefined,
    kumppani: data.kumppaniId ? parseInt(data.kumppaniId, 10) : undefined,
    tila,
    rivit: data.rivit.map((r, i) => ({
      rivi: i + 1,
      selite: r.selite,
      myyntikpl: parseFloat(r.myyntikpl) || 1,
      ahinta: parseFloat(r.ahinta) || 0,
      alvprosentti: parseFloat(r.alvprosentti) || 0,
      tuote: r.tuote,
    })),
  });

  const handleTallenna = handleSubmit(async (data) => {
    const lasku = muodostaDatan(data, TositeTila.VALMISLASKU);
    if (id) {
      await paivitaMutation.mutateAsync({ id, lasku });
      void navigate("/laskutus");
    } else {
      const tulos = await uusiMutation.mutateAsync(lasku);
      void navigate(`/laskutus/${tulos.id}`);
    }
  });

  const handleLuonnos = handleSubmit(async (data) => {
    const lasku = muodostaDatan(data, TositeTila.LUONNOS);
    if (id) {
      await paivitaMutation.mutateAsync({ id, lasku });
    } else {
      const tulos = await uusiMutation.mutateAsync(lasku);
      void navigate(`/laskutus/${tulos.id}`);
    }
  });

  const handleLaheta = handleSubmit(async (data) => {
    if (!id) {
      const lasku = muodostaDatan(data, TositeTila.VALMISLASKU);
      const tulos = await uusiMutation.mutateAsync(lasku);
      const email = window.prompt("Recipient email address:");
      if (email !== null) {
        await lahetaMutation.mutateAsync({ id: tulos.id, email: email || undefined });
      }
      void navigate(`/laskutus/${tulos.id}`);
    } else {
      const email = window.prompt("Recipient email address:");
      if (email !== null) {
        await lahetaMutation.mutateAsync({ id, email: email || undefined });
        void navigate("/laskutus");
      }
    }
  });

  const isPending =
    uusiMutation.isPending || paivitaMutation.isPending || lahetaMutation.isPending;
  const virhe =
    uusiMutation.error?.message ??
    paivitaMutation.error?.message ??
    lahetaMutation.error?.message;

  if (isLoading) {
    return (
      <div className="p-6">
        <p className="text-gray-400 text-sm">Loading...</p>
      </div>
    );
  }

  const kumppaniIdStr = watch("kumppaniId");

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => void navigate("/laskutus")}
          className="text-gray-400 hover:text-gray-600"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold flex-1">
          {id
            ? `Invoice ${olemassa?.sarja ?? "MY"}${olemassa?.tunniste ?? ""}`
            : "New invoice"}
        </h2>
        {id && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void api.downloadFile(
                laskuPdfUrl(bookId, id),
                `lasku-${olemassa?.sarja ?? "MY"}${olemassa?.tunniste ?? id}.pdf`
              )}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-600 transition-colors"
            >
              <FileText className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void api.downloadFile(
                finvoiceUrl(bookId, id),
                `lasku-${olemassa?.sarja ?? "MY"}${olemassa?.tunniste ?? id}.xml`
              )}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-kitsas-600 transition-colors"
            >
              <Download className="w-4 h-4" />
              FinVoice XML
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Basic fields */}
          <div className="bg-white border rounded-lg p-4 grid grid-cols-2 gap-4">
            {/* Customer */}
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Customer
              </label>
              <KumppaniHaku
                value={kumppaniIdStr ? parseInt(kumppaniIdStr, 10) : undefined}
                arvoNimi={olemassa?.kumppaniNimi ?? undefined}
                onChange={(kumpId) => setValue("kumppaniId", String(kumpId))}
                placeholder="Search customer..."
                endpoint="asiakkaat"
              />
              <input type="hidden" {...register("kumppaniId")} />
            </div>

            <div>
              <label htmlFor="lasku-laskupvm" className="block text-xs font-medium text-gray-600 mb-1">
                Invoice date
              </label>
              <input
                id="lasku-laskupvm"
                type="date"
                {...register("laskupvm")}
                className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>

            <div>
              <label htmlFor="lasku-erapvm" className="block text-xs font-medium text-gray-600 mb-1">
                Due date
              </label>
              <input
                id="lasku-erapvm"
                type="date"
                {...register("erapvm")}
                className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Reference number
              </label>
              <input
                type="text"
                {...register("viite")}
                placeholder="Auto-generated"
                className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Description
              </label>
              <input
                type="text"
                {...register("otsikko")}
                placeholder="Invoice heading"
                className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>
          </div>

          {/* Invoice lines */}
          <div className="bg-white border rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Invoice lines</span>
              <button
                type="button"
                onClick={() =>
                  append({ selite: "", myyntikpl: "1", ahinta: "0", alvprosentti: "24" })
                }
                className="flex items-center gap-1 text-xs text-kitsas-600 hover:text-kitsas-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
            </div>

            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-3 py-2 font-medium text-gray-600 w-32">Product</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Description</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">Qty</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-28">Unit price €</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-20">VAT %</th>
                  <th className="text-right px-3 py-2 font-medium text-gray-600 w-24">Total €</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field, idx) => {
                  const r = rivitWatched[idx];
                  const kpl = parseFloat(r?.myyntikpl ?? "1") || 0;
                  const hinta = parseFloat(r?.ahinta ?? "0") || 0;
                  const alvp = parseFloat(r?.alvprosentti ?? "0") || 0;
                  const total = kpl * hinta * (1 + alvp / 100);
                  return (
                    <tr key={field.id} className="border-b">
                      <td className="px-2 py-1.5">
                        <select
                          className="w-full text-xs border rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                          value={watch(`rivit.${idx}.tuote`) ?? ""}
                          onChange={(e) => {
                            const idNum = parseInt(e.target.value, 10);
                            const found = tuotteet.find((t) => t.id === idNum);
                            if (found) {
                              const tj = parseTuoteJson(found);
                              setValue(`rivit.${idx}.selite`, found.nimike ?? "");
                              setValue(`rivit.${idx}.ahinta`, String(tj.hinta ?? 0));
                              setValue(`rivit.${idx}.alvprosentti`, String(tj.alvprosentti ?? 0));
                              setValue(`rivit.${idx}.tuote`, found.id);
                            } else {
                              setValue(`rivit.${idx}.tuote`, undefined);
                            }
                          }}
                        >
                          <option value="">—</option>
                          {tuotteet.map((t) => (
                            <option key={t.id} value={t.id}>{t.nimike}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          {...register(`rivit.${idx}.selite`)}
                          placeholder="Description"
                          className="w-full text-sm border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          {...register(`rivit.${idx}.myyntikpl`)}
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-full text-sm border rounded px-2 py-1 text-right focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          {...register(`rivit.${idx}.ahinta`)}
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-full text-sm border rounded px-2 py-1 text-right focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <select
                          {...register(`rivit.${idx}.alvprosentti`)}
                          className="w-full text-sm border rounded px-1 py-1 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
                        >
                          {ALV_VAIHTOEHDOT.map((v) => (
                            <option key={v} value={v}>
                              {v}%
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-sm">
                        {total.toFixed(2)}
                      </td>
                      <td className="px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() => remove(idx)}
                          disabled={fields.length === 1}
                          className="text-gray-300 hover:text-red-500 disabled:opacity-20 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50 border-t">
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-sm text-gray-500">
                    Subtotal (excl. VAT)
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {yhteensa.netto.toFixed(2)} €
                  </td>
                  <td />
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-sm text-gray-500">
                    VAT
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {yhteensa.alv.toFixed(2)} €
                  </td>
                  <td />
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right text-sm font-semibold text-gray-700">
                    Total (incl. VAT)
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">
                    {yhteensa.brutto.toFixed(2)} €
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Error */}
          {virhe && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
              {virhe}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pb-4">
            <button
              type="button"
              onClick={() => void handleLuonnos()}
              disabled={isPending}
              className="px-4 py-2 text-sm border rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              Save as draft
            </button>
            <button
              type="button"
              onClick={() => void handleLaheta()}
              disabled={isPending}
              className="px-4 py-2 text-sm border border-green-600 text-green-700 rounded hover:bg-green-50 disabled:opacity-50 transition-colors"
            >
              Save &amp; send
            </button>
            <button
              type="button"
              onClick={() => void handleTallenna()}
              disabled={isPending}
              className="px-4 py-2 text-sm bg-kitsas-600 text-white rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? "Saving..." : "Save invoice"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
