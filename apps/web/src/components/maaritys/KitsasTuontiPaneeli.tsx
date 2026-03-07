/**
 * KitsasTuontiPaneeli — .kitsas SQLite-tiedoston tuonti PostgreSQL-kirjanpitoon
 */
import { useRef, useState } from "react";
import { Upload, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { api } from "../../api/client.js";
interface MigraatioTilasto {
  asetus: number;
  tilikausi: number;
  tili: number;
  otsikko: number;
  kohdennus: number;
  budjetti: number;
  ryhma: number;
  kumppani: number;
  kumppaniIban: number;
  kumppaniRyhmassa: number;
  tosite: number;
  tositeloki: number;
  vienti: number;
  merkkaus: number;
  liite: number;
  tuote: number;
  rivi: number;
  vakioviite: number;
  alvIlmoitus: number;
  liiteVirhe: number;
}

type Tila = "odottaa" | "ladataan" | "valmis" | "virhe";

const TAULURIVIT: { avain: keyof MigraatioTilasto; label: string }[] = [
  { avain: "tosite", label: "Vouchers" },
  { avain: "vienti", label: "Journal lines" },
  { avain: "liite", label: "Attachments" },
  { avain: "tili", label: "Accounts" },
  { avain: "tilikausi", label: "Fiscal years" },
  { avain: "kumppani", label: "Partners" },
  { avain: "kohdennus", label: "Cost centers" },
  { avain: "ryhma", label: "Groups" },
  { avain: "tuote", label: "Products" },
  { avain: "asetus", label: "Settings" },
  { avain: "budjetti", label: "Budget rows" },
  { avain: "vakioviite", label: "Standing references" },
  { avain: "alvIlmoitus", label: "VAT declarations" },
];

export function KitsasTuontiPaneeli() {
  const [tila, setTila] = useState<Tila>("odottaa");
  const [tilasto, setTilasto] = useState<MigraatioTilasto | null>(null);
  const [virheViesti, setVirheViesti] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const kasittele = async (tiedosto: File) => {
    setTila("ladataan");
    setVirheViesti(null);

    const formData = new FormData();
    formData.append("file", tiedosto);

    try {
      const vastaus = await api.uploadFile<{ ok: boolean; tilasto: MigraatioTilasto }>(
        api.kirjanpitoPolku("/tuonti/kitsas"),
        formData
      );
      setTilasto(vastaus.tilasto);
      setTila("valmis");
    } catch (err) {
      setVirheViesti(err instanceof Error ? err.message : "Import failed");
      setTila("virhe");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void kasittele(f);
    // reset input so same file can be re-selected
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) void kasittele(f);
  };

  return (
    <div className="space-y-4">
      {/* Varoitusbanneri */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700">
        <strong>Warning:</strong> Only import into an <em>empty</em> ledger. All
        existing vouchers, accounts and settings will be overwritten. This action
        cannot be undone.
      </div>

      {/* Latausalue */}
      {tila === "odottaa" || tila === "virhe" ? (
        <>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="border-2 border-dashed border-gray-300 rounded-lg p-10 flex flex-col items-center gap-3 text-gray-500 hover:border-kitsas-400 hover:bg-kitsas-50/30 transition-colors cursor-pointer"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="w-8 h-8 text-gray-400" />
            <p className="text-sm font-medium">
              Drop a <code>.kitsas</code> file here, or click to browse
            </p>
            <p className="text-xs text-gray-400">
              Kitsas SQLite ledger file
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".kitsas"
            className="hidden"
            onChange={handleFileChange}
          />

          {tila === "virhe" && virheViesti && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{virheViesti}</span>
            </div>
          )}
        </>
      ) : null}

      {/* Latausanimaatio */}
      {tila === "ladataan" && (
        <div className="flex flex-col items-center gap-3 py-12 text-gray-500">
          <Loader2 className="w-8 h-8 animate-spin text-kitsas-500" />
          <p className="text-sm font-medium">Importing — this may take a moment…</p>
          <p className="text-xs text-gray-400">
            Uploading attachments to S3 and migrating data to PostgreSQL
          </p>
        </div>
      )}

      {/* Tulos */}
      {tila === "valmis" && tilasto && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium text-sm">Import successful</span>
          </div>

          <div className="bg-white border rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 border-b">
              <span className="text-sm font-medium text-gray-700">
                Imported rows
              </span>
            </div>
            <table className="w-full text-sm">
              <tbody>
                {TAULURIVIT.map(({ avain, label }) => {
                  const n = tilasto[avain] as number;
                  if (n === 0) return null;
                  return (
                    <tr key={avain} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-1.5 text-gray-600">{label}</td>
                      <td className="px-4 py-1.5 text-right font-mono font-medium text-gray-800">
                        {n.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
                {tilasto.liiteVirhe > 0 && (
                  <tr className="border-b last:border-0 bg-amber-50">
                    <td className="px-4 py-1.5 text-amber-700">
                      Attachment upload failures
                    </td>
                    <td className="px-4 py-1.5 text-right font-mono font-medium text-amber-700">
                      {tilasto.liiteVirhe.toLocaleString()}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-gray-500">
            Navigate to <strong>Browse</strong> to see the imported vouchers.
          </p>
        </div>
      )}
    </div>
  );
}
