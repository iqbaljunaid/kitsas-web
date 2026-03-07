import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * LiitteetPaneeli — tositteen liitteiden hallinta
 * Listaa liitteet, mahdollistaa latauksen ja poistamisen.
 */
import { useRef } from "react";
import { useLiitteet, useUploadLiiteMutation, usePoistaLiiteMutation, useLiiteUrl, } from "../../api/liitteet.js";
import { Paperclip, Trash2, Download, Upload } from "lucide-react";
function LiiteRiviSisalto({ liite, onPoista, }) {
    const { data: urlData, refetch, isFetching } = useLiiteUrl(liite.id);
    const handleDownload = async () => {
        if (urlData?.url) {
            window.open(urlData.url, "_blank");
        }
        else {
            const result = await refetch();
            if (result.data?.url)
                window.open(result.data.url, "_blank");
        }
    };
    const isImage = liite.tyyppi?.startsWith("image/");
    const isPdf = liite.tyyppi === "application/pdf";
    return (_jsxs("div", { className: "flex items-center gap-2 px-3 py-2 border-b hover:bg-gray-50 text-sm", children: [_jsx(Paperclip, { className: "w-4 h-4 text-gray-400 shrink-0" }), _jsx("span", { className: "flex-1 truncate text-gray-700", children: liite.nimi ?? "Attachment" }), _jsx("span", { className: "text-xs text-gray-400 shrink-0", children: isImage ? "Image" : isPdf ? "PDF" : liite.tyyppi ?? "File" }), _jsx("button", { onClick: handleDownload, disabled: isFetching, className: "text-gray-400 hover:text-kitsas-600 transition-colors disabled:opacity-40", title: "Download", children: _jsx(Download, { className: "w-4 h-4" }) }), _jsx("button", { onClick: () => onPoista(liite.id), className: "text-gray-400 hover:text-red-500 transition-colors", title: "Delete", children: _jsx(Trash2, { className: "w-4 h-4" }) })] }));
}
export function LiitteetPaneeli({ tositeId }) {
    const tiedostoRef = useRef(null);
    const { data: liitteet, isLoading } = useLiitteet(tositeId);
    const upload = useUploadLiiteMutation(tositeId);
    const poista = usePoistaLiiteMutation();
    const handleTiedosto = (e) => {
        const tiedosto = e.target.files?.[0];
        if (tiedosto) {
            upload.mutate(tiedosto);
            e.target.value = "";
        }
    };
    const handlePoista = (liiteId) => {
        if (confirm("Delete this attachment?")) {
            poista.mutate(liiteId);
        }
    };
    return (_jsxs("div", { className: "border-t bg-white", children: [_jsxs("div", { className: "flex items-center justify-between px-3 py-2 bg-gray-50 border-b", children: [_jsxs("h3", { className: "text-sm font-medium text-gray-700", children: ["Attachments ", liitteet?.length ? `(${liitteet.length})` : ""] }), _jsxs("button", { onClick: () => tiedostoRef.current?.click(), disabled: upload.isPending, className: "flex items-center gap-1.5 text-xs text-kitsas-600 hover:text-kitsas-700 disabled:opacity-50", children: [_jsx(Upload, { className: "w-3.5 h-3.5" }), upload.isPending ? "Uploading..." : "Upload file"] }), _jsx("input", { ref: tiedostoRef, type: "file", className: "hidden", onChange: handleTiedosto })] }), isLoading && (_jsx("p", { className: "text-xs text-gray-400 px-3 py-2", children: "Loading..." })), liitteet?.length === 0 && !isLoading && (_jsx("p", { className: "text-xs text-gray-400 px-3 py-2", children: "No attachments" })), liitteet?.map((l) => (_jsx(LiiteRiviSisalto, { liite: l, onPoista: handlePoista }, l.id))), upload.isError && (_jsxs("p", { className: "text-xs text-red-600 px-3 py-2", children: ["Upload failed: ", upload.error.message] }))] }));
}
