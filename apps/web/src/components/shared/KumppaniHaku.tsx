/**
 * KumppaniHaku — uudelleenkäytettävä kumppanin hakukombolaatikko
 *
 * Show-on-focus: shows existing partners immediately on click/focus.
 * Debounced search: refines results when input length >= 2, after 300ms delay.
 * Inline "Create new": appears at bottom of dropdown when input is non-empty.
 * Dropdown closes on outside click.
 */
import { useState, useEffect, useRef } from "react";
import { Plus, Loader2 } from "lucide-react";
import {
  useKumppanit,
  useAsiakkaat,
  useToimittajat,
  useUusiKumppaniMutation,
} from "../../api/kumppani.js";

interface KumppaniHakuProps {
  value: number | undefined;
  arvoNimi?: string | undefined;
  onChange: (id: number, nimi: string) => void;
  placeholder?: string | undefined;
  className?: string | undefined;
  endpoint?: "kumppanit" | "asiakkaat" | "toimittajat" | undefined;
}

export function KumppaniHaku({
  value: _value,
  arvoNimi,
  onChange,
  placeholder = "Search partner...",
  className,
  endpoint,
}: KumppaniHakuProps) {
  const [inputArvo, setInputArvo] = useState(arvoNimi ?? "");
  const [debouncedHaku, setDebouncedHaku] = useState("");
  const [nakyvissa, setNakyvissa] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync pre-populated name when loaded from server (editing existing record)
  useEffect(() => {
    if (arvoNimi && !inputArvo) setInputArvo(arvoNimi);
  }, [arvoNimi]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce input → query
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedHaku(inputArvo), 300);
    return () => clearTimeout(timer);
  }, [inputArvo]);

  const hakuAktiivinen = debouncedHaku.length >= 2;
  const isKaikki = !endpoint || endpoint === "kumppanit";

  // Initial lists — loaded when dropdown opens, before typing
  const { data: alkuKaikki } = useKumppanit(undefined, {
    enabled: nakyvissa && isKaikki,
  });
  const { data: alkuAsiakkaat } = useAsiakkaat(undefined, {
    enabled: nakyvissa && endpoint === "asiakkaat",
  });
  const { data: alkuToimittajat } = useToimittajat(undefined, {
    enabled: nakyvissa && endpoint === "toimittajat",
  });

  // Search results — loaded when ≥ 2 chars typed
  const { data: hakuKaikki } = useKumppanit(
    hakuAktiivinen ? debouncedHaku : undefined,
    { enabled: hakuAktiivinen && isKaikki }
  );
  const { data: hakuAsiakkaat } = useAsiakkaat(
    hakuAktiivinen ? debouncedHaku : undefined,
    { enabled: hakuAktiivinen && endpoint === "asiakkaat" }
  );
  const { data: hakuToimittajat } = useToimittajat(
    hakuAktiivinen ? debouncedHaku : undefined,
    { enabled: hakuAktiivinen && endpoint === "toimittajat" }
  );

  const alkuLista =
    endpoint === "asiakkaat" ? alkuAsiakkaat :
    endpoint === "toimittajat" ? alkuToimittajat :
    alkuKaikki;

  const hakuTulokset =
    endpoint === "asiakkaat" ? hakuAsiakkaat :
    endpoint === "toimittajat" ? hakuToimittajat :
    hakuKaikki;

  const tulokset = (hakuAktiivinen ? hakuTulokset : alkuLista)?.slice(0, 20) ?? [];

  const luoMutation = useUusiKumppaniMutation();

  async function handleLuoUusi() {
    const nimi = inputArvo.trim();
    if (!nimi) return;
    const tulos = await luoMutation.mutateAsync({ nimi });
    if (tulos.id !== undefined) {
      onChange(tulos.id, nimi);
      setInputArvo(nimi);
      setNakyvissa(false);
    }
  }

  // Close on outside click
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setNakyvissa(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const hasInput = inputArvo.trim().length > 0;
  const naytetaanDropdown = nakyvissa && (tulokset.length > 0 || hasInput);

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <input
        type="text"
        value={inputArvo}
        onChange={(e) => {
          setInputArvo(e.target.value);
          setNakyvissa(true);
        }}
        onFocus={() => setNakyvissa(true)}
        placeholder={placeholder}
        className="w-full text-sm border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-kitsas-500"
      />
      {naytetaanDropdown && (
        <div className="absolute z-20 left-0 right-0 top-full bg-white border rounded shadow-md mt-0.5 max-h-48 overflow-auto">
          {tulokset.map((k) => (
            <button
              key={k.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(k.id!, k.nimi);
                setInputArvo(k.nimi);
                setNakyvissa(false);
              }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
            >
              {k.nimi}
              {k.alvtunnus && (
                <span className="ml-2 text-xs text-gray-400">{k.alvtunnus}</span>
              )}
            </button>
          ))}
          {hasInput && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void handleLuoUusi()}
              disabled={luoMutation.isPending}
              className="w-full text-left px-3 py-2 text-sm text-kitsas-600 border-t border-gray-100 hover:bg-kitsas-50 flex items-center gap-1.5 disabled:opacity-50"
            >
              {luoMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Add &ldquo;{inputArvo.trim()}&rdquo; as new partner
            </button>
          )}
        </div>
      )}
    </div>
  );
}
