/**
 * LiitteetPaneeli — tositteen liitteiden hallinta
 * Listaa liitteet, mahdollistaa latauksen ja poistamisen.
 */
import { useRef } from "react";
import {
  useLiitteet,
  useUploadLiiteMutation,
  usePoistaLiiteMutation,
  useLiiteUrl,
  type LiiteInfo,
} from "../../api/liitteet.js";
import { Paperclip, Trash2, Download, Upload } from "lucide-react";

function LiiteRiviSisalto({
  liite,
  onPoista,
}: {
  liite: LiiteInfo;
  onPoista: (id: number) => void;
}) {
  const { data: urlData, refetch, isFetching } = useLiiteUrl(liite.id);

  const handleDownload = async () => {
    if (urlData?.url) {
      window.open(urlData.url, "_blank");
    } else {
      const result = await refetch();
      if (result.data?.url) window.open(result.data.url, "_blank");
    }
  };

  const isImage = liite.tyyppi?.startsWith("image/");
  const isPdf = liite.tyyppi === "application/pdf";

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b hover:bg-gray-50 text-sm">
      <Paperclip className="w-4 h-4 text-gray-400 shrink-0" />
      <span className="flex-1 truncate text-gray-700">
        {liite.nimi ?? "Attachment"}
      </span>
      <span className="text-xs text-gray-400 shrink-0">
        {isImage ? "Image" : isPdf ? "PDF" : liite.tyyppi ?? "File"}
      </span>
      <button
        onClick={handleDownload}
        disabled={isFetching}
        className="text-gray-400 hover:text-kitsas-600 transition-colors disabled:opacity-40"
        title="Download"
      >
        <Download className="w-4 h-4" />
      </button>
      <button
        onClick={() => onPoista(liite.id)}
        className="text-gray-400 hover:text-red-500 transition-colors"
        title="Delete"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

interface LiitteetPaneeliProps {
  tositeId: number;
}

export function LiitteetPaneeli({ tositeId }: LiitteetPaneeliProps) {
  const tiedostoRef = useRef<HTMLInputElement>(null);
  const { data: liitteet, isLoading } = useLiitteet(tositeId);
  const upload = useUploadLiiteMutation(tositeId);
  const poista = usePoistaLiiteMutation();

  const handleTiedosto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const tiedosto = e.target.files?.[0];
    if (tiedosto) {
      upload.mutate(tiedosto);
      e.target.value = "";
    }
  };

  const handlePoista = (liiteId: number) => {
    if (confirm("Delete this attachment?")) {
      poista.mutate(liiteId);
    }
  };

  return (
    <div className="border-t bg-white">
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b">
        <h3 className="text-sm font-medium text-gray-700">
          Attachments {liitteet?.length ? `(${liitteet.length})` : ""}
        </h3>
        <button
          onClick={() => tiedostoRef.current?.click()}
          disabled={upload.isPending}
          className="flex items-center gap-1.5 text-xs text-kitsas-600 hover:text-kitsas-700 disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          {upload.isPending ? "Uploading..." : "Upload file"}
        </button>
        <input
          ref={tiedostoRef}
          type="file"
          className="hidden"
          onChange={handleTiedosto}
        />
      </div>

      {isLoading && (
        <p className="text-xs text-gray-400 px-3 py-2">Loading...</p>
      )}

      {liitteet?.length === 0 && !isLoading && (
        <p className="text-xs text-gray-400 px-3 py-2">No attachments</p>
      )}

      {liitteet?.map((l) => (
        <LiiteRiviSisalto key={l.id} liite={l} onPoista={handlePoista} />
      ))}

      {upload.isError && (
        <p className="text-xs text-red-600 px-3 py-2">
          Upload failed: {upload.error.message}
        </p>
      )}
    </div>
  );
}
