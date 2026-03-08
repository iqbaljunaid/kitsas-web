/**
 * OCR-palvelu — tekstin tunnistus laskuista
 *
 * PDF-laskut: pdfjs-dist getTextContent() -tekstinpoiminta (ei canvasia tarvita)
 * Kuvatiedostot (JPEG, PNG): Tesseract.js optinen tekstintunnistus
 */
import { createWorker, type Worker } from "tesseract.js";

export interface OcrEhdotus {
  toimittaja?: string | undefined;
  ytunnus?: string | undefined;
  pvm?: string | undefined;
  erapvm?: string | undefined;
  summa?: number | undefined;
  viite?: string | undefined;
  alvProsentti?: number | undefined;
  tiedostoNimi: string;
  mimetyyppi: string;
}

// Singleton Tesseract-worker — ladataan kerran, käytetään useasti
let _worker: Worker | undefined;

async function haeWorker(): Promise<Worker> {
  if (!_worker) {
    _worker = await createWorker(["fin", "eng"]);
  }
  return _worker;
}

/** Pura teksti PDF-bufferista käyttäen pdfjs-dist */
async function tunnistaPdfTeksti(buffer: Buffer): Promise<string> {
  // Dynaaminen import — pdfjs-dist on ESM-vain paketti
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

  // Pois käytöstä web worker -käyttö Node.js-ympäristössä
  pdfjsLib.GlobalWorkerOptions.workerSrc = "";

  const uint8 = new Uint8Array(buffer);
  const doc = await pdfjsLib.getDocument({ data: uint8, disableFontFace: true }).promise;

  const sivutekstit: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const sivu = await doc.getPage(i);
    const content = await sivu.getTextContent();
    const sivuteksti = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    sivutekstit.push(sivuteksti);
  }
  return sivutekstit.join("\n");
}

/** Optinen tunnistus kuvatiedostolle Tesseract.js:llä */
async function tunnistaKuvaTeksti(buffer: Buffer): Promise<string> {
  const worker = await haeWorker();
  const { data } = await worker.recognize(buffer);
  return data.text;
}

// Suomalainen päivämäärä DD.MM.YYYY → ISO YYYY-MM-DD
function parsePvm(s: string): string {
  const m = s.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!m) return "";
  return `${m[3]}-${m[2]}-${m[1]}`;
}

// Suomalainen lukumuoto "1.234,56" tai "1234,56" tai "1234.56" → sentit
function parseSumma(s: string): number {
  // Poista tuhaterottimet (piste ennen 3:a numeroa)
  const ilmanTuhat = s.replace(/\.(?=\d{3}(?:[,\s]|$))/g, "").replace(/\s/g, "");
  // Korvaa desimaaripilkku pisteellä
  const normalized = ilmanTuhat.replace(",", ".");
  const arvo = parseFloat(normalized);
  if (isNaN(arvo)) return 0;
  return Math.round(arvo * 100);
}

/** Pää-OCR-funktio — palauttaa parsitut kentät */
export async function suoritaOcr(
  buffer: Buffer,
  mimetyyppi: string,
  tiedostoNimi: string
): Promise<OcrEhdotus> {
  const ehdotus: OcrEhdotus = { tiedostoNimi, mimetyyppi };

  let teksti = "";
  try {
    if (mimetyyppi === "application/pdf") {
      teksti = await tunnistaPdfTeksti(buffer);
      // Jos PDF:ssä on vähän tekstiä (skannattu PDF), Tesseract ei auta
      // ilman PDF→kuva-muunnosta (canvas). Palataan tyhjällä tuloksella.
    } else {
      // image/jpeg tai image/png — optinen tunnistus
      teksti = await tunnistaKuvaTeksti(buffer);
    }
  } catch (err) {
    // OCR-virhe ei kaada koko pyyntöä — palautetaan tyhjä ehdotus
    console.error("OCR-virhe:", err);
    return ehdotus;
  }

  if (!teksti.trim()) return ehdotus;

  // --- Päivämäärä ---
  const pvmRegex = /(\d{2})\.(\d{2})\.(\d{4})/g;
  const pvmMatchit = [...teksti.matchAll(pvmRegex)];
  if (pvmMatchit.length > 0 && pvmMatchit[0]) {
    ehdotus.pvm = parsePvm(pvmMatchit[0][0]);
  }

  // --- Eräpäivä ---
  const eraRegex =
    /(?:Er[äa]p[äa]iv[äa]|Due\s*date|F[öo]rfallodatum)[:\s]+(\d{2}\.\d{2}\.\d{4})/i;
  const eraMatch = teksti.match(eraRegex);
  if (eraMatch?.[1]) {
    ehdotus.erapvm = parsePvm(eraMatch[1]);
  } else if (pvmMatchit.length > 1 && pvmMatchit[1]) {
    // Toinen päivämäärä on usein eräpäivä
    ehdotus.erapvm = parsePvm(pvmMatchit[1][0]);
  }

  // --- Summa --- Etsi suurin EUR-summa maksun yhteydessä
  const summaAvainsanat =
    /(?:Yhteens[äa]|Maksettava|Total|Summa|Att\s+betala)[:\s]+([\d\s.]+(?:,\d{2})?)\s*(?:EUR|€)?/gi;
  let suurinSumma = 0;
  for (const m of teksti.matchAll(summaAvainsanat)) {
    if (m[1]) {
      const arvo = parseSumma(m[1]);
      if (arvo > suurinSumma) suurinSumma = arvo;
    }
  }
  if (suurinSumma === 0) {
    // Varavaihtoehto: kaikki EUR-summat
    const eurRegex = /([\d\s.]+(?:,\d{2})?)\s*(?:EUR|€)/gi;
    for (const m of teksti.matchAll(eurRegex)) {
      if (m[1]) {
        const arvo = parseSumma(m[1]);
        if (arvo > suurinSumma) suurinSumma = arvo;
      }
    }
  }
  if (suurinSumma > 0) ehdotus.summa = suurinSumma;

  // --- Viitenumero --- RF-viite tai numeerinen viite
  const rfMatch = teksti.match(/RF\d{2}[\d\s]+/);
  if (rfMatch) {
    ehdotus.viite = rfMatch[0].replace(/\s/g, "");
  } else {
    const viiteMatch = teksti.match(
      /(?:Viite|Viitenumero|Ref\.?)[:\s]+(\d[\d\s]{3,18}\d)/i
    );
    if (viiteMatch?.[1]) {
      ehdotus.viite = viiteMatch[1].replace(/\s/g, "");
    }
  }

  // --- Y-tunnus / ALV-tunnus ---
  const ytMatch = teksti.match(/(?:FI\d{8}|\bY-tunnus[:\s]+\d{7}-\d)/i);
  if (ytMatch) ehdotus.ytunnus = ytMatch[0].replace(/\s/g, "");

  // --- ALV-prosentti ---
  const alvMatch = teksti.match(
    /(?:ALV|Moms|VAT)[:\s]*(\d{1,2}(?:[.,]\d)?)\s*%/i
  );
  if (alvMatch?.[1]) {
    const alvPros = parseFloat(alvMatch[1].replace(",", "."));
    const sallitut = [0, 10, 14, 25.5];
    if (sallitut.includes(alvPros)) ehdotus.alvProsentti = alvPros;
  }

  // --- Toimittajan nimi (heuristiikka) ---
  // Etsi ensimmäinen isolla alkava rivi tekstin yläosasta (ei pvm tai summa)
  const rivit = teksti
    .split(/[\n\r]+/)
    .map((r) => r.trim())
    .filter((r) => r.length >= 3 && r.length <= 60);
  const pvmRe = /\d{2}\.\d{2}\.\d{4}/;
  const eurRe = /(?:EUR|€|\d+[,.]\d{2})/;
  const ylakolmannes = rivit.slice(0, Math.ceil(rivit.length / 3));
  for (const rivi of ylakolmannes) {
    if (!pvmRe.test(rivi) && !eurRe.test(rivi) && /^[A-ZÄÖÅ]/.test(rivi)) {
      ehdotus.toimittaja = rivi;
      break;
    }
  }

  return ehdotus;
}
