/**
 * OcrModal — OCR-tunnistuksen tulosten tarkistus- ja muokkauslomake
 *
 * Avautuu kun tiedoston OCR-tunnistus on valmis.
 * Käyttäjä tarkistaa/korjaa kentät ennen ostolaskun tallennusta.
 */
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { X, Loader2 } from "lucide-react";
import { KumppaniHaku } from "../shared/KumppaniHaku.js";
import { TositeTila } from "@kitsas/domain";
import type { OcrEhdotus } from "../../api/ostolaskut.js";

interface OcrModalProps {
  ehdotus: OcrEhdotus;
  tiedosto: File;
  isPending: boolean;
  onSulje: () => void;
  onVahvista: (formData: FormData) => void;
}

interface LomakeData {
  laskupvm: string;
  erapvm: string;
  otsikko: string;
  viite: string;
  tila: string; // "20" tai "50"
  kumppani: number | undefined;
  kumppaniNimi: string | undefined;
}

export function OcrModal({
  ehdotus,
  tiedosto,
  isPending,
  onSulje,
  onVahvista,
}: OcrModalProps) {
  const { register, handleSubmit, setValue, watch, formState: { errors } } =
    useForm<LomakeData>({
      defaultValues: {
        laskupvm: ehdotus.pvm ?? new Date().toISOString().slice(0, 10),
        erapvm: ehdotus.erapvm ?? "",
        otsikko: ehdotus.tiedostoNimi.replace(/\.[^.]+$/, ""),
        viite: ehdotus.viite ?? "",
        tila: String(TositeTila.SAAPUNUT),
        kumppani: undefined,
        kumppaniNimi: ehdotus.toimittaja,
      },
    });

  const kumppani = watch("kumppani");
  const kumppaniNimi = watch("kumppaniNimi");

  // Aseta toimittajanimi ehdotuksesta otsikoksi jos ei muuta dataa
  useEffect(() => {
    if (ehdotus.toimittaja) {
      setValue("kumppaniNimi", ehdotus.toimittaja);
    }
  }, [ehdotus.toimittaja, setValue]);

  function onSubmit(data: LomakeData) {
    const formData = new FormData();
    formData.append(
      "data",
      JSON.stringify({
        laskupvm: data.laskupvm || undefined,
        erapvm: data.erapvm || undefined,
        otsikko: data.otsikko || undefined,
        viite: data.viite || undefined,
        tila: parseInt(data.tila, 10),
        kumppani: data.kumppani,
      })
    );
    formData.append("tiedosto", tiedosto);
    onVahvista(formData);
  }

  const euroSumma =
    ehdotus.summa !== undefined
      ? (ehdotus.summa / 100).toFixed(2) + " €"
      : "—";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        {/* Otsikkorivi */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <h2 className="text-base font-semibold">Review extracted data</h2>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">
              {tiedosto.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onSulje}
            disabled={isPending}
            className="p-1 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* OCR-tunnistettu summa (vain tieto) */}
        {ehdotus.summa !== undefined && (
          <div className="bg-blue-50 px-5 py-2 text-sm text-blue-700 flex justify-between">
            <span>Detected total amount (incl. VAT)</span>
            <span className="font-mono font-medium">{euroSumma}</span>
          </div>
        )}

        {/* Lomake */}
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="px-5 py-4 space-y-4">
          {/* Toimittaja */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Supplier
            </label>
            <KumppaniHaku
              value={kumppani}
              arvoNimi={kumppaniNimi}
              endpoint="toimittajat"
              placeholder="Search supplier..."
              onChange={(id, nimi) => {
                setValue("kumppani", id);
                setValue("kumppaniNimi", nimi);
              }}
            />
          </div>

          {/* Laskupäivä + Eräpäivä */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Invoice date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register("laskupvm", { required: true })}
                className={`w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500 ${
                  errors.laskupvm ? "border-red-400" : ""
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Due date
              </label>
              <input
                type="date"
                {...register("erapvm")}
                className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
              />
            </div>
          </div>

          {/* Viite */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Reference number
            </label>
            <input
              type="text"
              {...register("viite")}
              placeholder="RF... or numeric reference"
              className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
          </div>

          {/* Kuvaus */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Description
            </label>
            <input
              type="text"
              {...register("otsikko")}
              className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
            />
          </div>

          {/* Tila */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">
              Status
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  value={String(TositeTila.SAAPUNUT)}
                  {...register("tila")}
                  className="accent-kitsas-600"
                />
                Received
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  value={String(TositeTila.LUONNOS)}
                  {...register("tila")}
                  className="accent-kitsas-600"
                />
                Draft
              </label>
            </div>
          </div>

          {/* Toimintopainikkeet */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onSulje}
              disabled={isPending}
              className="px-4 py-1.5 text-sm border rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-kitsas-600 text-white text-sm rounded hover:bg-kitsas-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save invoice"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
