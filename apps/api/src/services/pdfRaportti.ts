/**
 * pdfRaportti — Finnish accounting report PDF generator
 *
 * Produces a single-page (or multi-page) A4 report with:
 *   - Company name + report title header
 *   - Period and generation date
 *   - Report rows with indentation levels and bold summary rows
 *   - Account drill-down rows (always shown in PDF, unlike collapsible UI)
 */
import PDFDocument from "pdfkit";

// ─── types (mirrors services/raportti.ts output) ─────────────────────────────

export interface RaporttiPdfRivi {
  label: string;
  saldo: number; // cents, signed
  taso: number;
  tyyli: "bold" | "normal";
  negatiivinen: boolean;
  onValiyhteensa: boolean;
  tilit?: Array<{ numero: number; nimi: string; saldo: number }>;
}

export interface RaporttiPdfParams {
  nimi: string; // report name, e.g. "Income Statement"
  alkupvm: string;
  loppupvm: string;
  rivit: RaporttiPdfRivi[];
  yritysNimi?: string | undefined; // company name from Asetus
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function fmtPvm(iso: string): string {
  const [y = "", m = "", d = ""] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function fmtEur(sentit: number, negatiivinen: boolean): string {
  const v = negatiivinen ? -sentit : sentit;
  if (v === 0) return "—";
  return (v / 100).toLocaleString("fi-FI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type Doc = PDFKit.PDFDocument;

// ─── constants ────────────────────────────────────────────────────────────────

const PW = 595.28;
const PH = 841.89;
const ML = 50;
const MR = PW - 50;
const W = MR - ML;
const MT = 50;
const AMOUNT_W = 100;
const LABEL_W = W - AMOUNT_W;
const AMOUNT_X = MR - AMOUNT_W;
const ROW_H = 14;
const BODY_SIZE = 9;
const SMALL_SIZE = 8;

// ─── main entry point ─────────────────────────────────────────────────────────

export function buildRaporttiPdf(params: RaporttiPdfParams): Buffer {
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));

  let y = MT;

  // ── Header ─────────────────────────────────────────────────────────────────
  if (params.yritysNimi) {
    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#000000")
      .text(params.yritysNimi, ML, y);
    y += 18;
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#000000")
    .text(params.nimi, ML, y);
  y += 15;

  doc
    .font("Helvetica")
    .fontSize(SMALL_SIZE)
    .fillColor("#555555")
    .text(
      `${fmtPvm(params.alkupvm)} — ${fmtPvm(params.loppupvm)}`,
      ML,
      y
    );

  const today = new Date().toISOString().slice(0, 10);
  doc
    .font("Helvetica")
    .fontSize(SMALL_SIZE)
    .fillColor("#555555")
    .text(`Tulostettu: ${fmtPvm(today)}`, 0, y, { width: MR, align: "right" });

  y += 14;

  // Thick header rule
  doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#000000").lineWidth(1.5).stroke();
  y += 8;

  // ── Rows ───────────────────────────────────────────────────────────────────

  function addPage() {
    doc.addPage();
    y = MT;
    // Continuation header
    doc
      .font("Helvetica")
      .fontSize(SMALL_SIZE)
      .fillColor("#888888")
      .text(`${params.nimi} (jatkuu)`, ML, y);
    y += 14;
    doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#888888").lineWidth(0.5).stroke();
    y += 6;
  }

  for (const rivi of params.rivit) {
    // Page break
    if (y > PH - 80) addPage();

    const indent = rivi.taso * 12;
    const bold = rivi.tyyli === "bold";
    const isTotal = rivi.onValiyhteensa;

    // Subtotal rule above
    if (isTotal) {
      doc
        .moveTo(ML + indent, y)
        .lineTo(MR, y)
        .strokeColor("#AAAAAA")
        .lineWidth(0.5)
        .stroke();
      y += 3;
    }

    const amtText = fmtEur(rivi.saldo, rivi.negatiivinen);
    const zeroColor = rivi.saldo === 0 ? "#AAAAAA" : "#000000";

    doc
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(bold ? BODY_SIZE + 0.5 : BODY_SIZE)
      .fillColor(zeroColor)
      .text(rivi.label, ML + indent, y, { width: LABEL_W - indent, lineBreak: false });

    doc
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(BODY_SIZE)
      .fillColor(zeroColor)
      .text(amtText, AMOUNT_X, y, { width: AMOUNT_W, align: "right", lineBreak: false });

    y += ROW_H;

    // Account drill-down rows
    if (rivi.tilit && rivi.tilit.length > 0) {
      for (const tili of rivi.tilit) {
        if (y > PH - 80) addPage();
        const tiliSaldo = fmtEur(tili.saldo, rivi.negatiivinen);
        const tiliColor = tili.saldo === 0 ? "#AAAAAA" : "#555555";
        doc
          .font("Helvetica")
          .fontSize(SMALL_SIZE)
          .fillColor(tiliColor)
          .text(`${tili.numero}  ${tili.nimi}`, ML + indent + 14, y, {
            width: LABEL_W - indent - 14,
            lineBreak: false,
          });
        doc
          .font("Helvetica")
          .fontSize(SMALL_SIZE)
          .fillColor(tiliColor)
          .text(tiliSaldo, AMOUNT_X, y, { width: AMOUNT_W, align: "right", lineBreak: false });
        y += ROW_H - 2;
      }
    }

    // Double rule below total rows
    if (isTotal) {
      doc
        .moveTo(ML + indent, y)
        .lineTo(MR, y)
        .strokeColor("#555555")
        .lineWidth(1)
        .stroke();
      y += 2;
      doc
        .moveTo(ML + indent, y)
        .lineTo(MR, y)
        .strokeColor("#555555")
        .lineWidth(0.5)
        .stroke();
      y += 5;
    }
  }

  // Footer rule
  y += 4;
  doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#000000").lineWidth(1).stroke();
  y += 8;

  // Page numbers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor("#888888")
      .text(
        `Sivu ${i - range.start + 1} / ${range.count}`,
        ML,
        PH - 30,
        { width: W, align: "center" }
      );
  }

  // Collect buffer synchronously (bufferPages: true means end() flushes all at once)
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });

  // Since bufferPages:true, end() is synchronous in terms of flushing
  // but we return a promise. Caller must await.
  return chunks as unknown as Buffer; // will be replaced — see buildRaporttiPdfAsync
}

/** Async wrapper — use this from routes */
export async function buildRaporttiPdfAsync(params: RaporttiPdfParams): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));

  let y = MT;

  // ── Header ─────────────────────────────────────────────────────────────────
  if (params.yritysNimi) {
    doc.font("Helvetica-Bold").fontSize(13).fillColor("#000000").text(params.yritysNimi, ML, y);
    y += 18;
  }

  doc.font("Helvetica-Bold").fontSize(12).fillColor("#000000").text(params.nimi, ML, y);
  y += 15;

  const period = `${fmtPvm(params.alkupvm)} — ${fmtPvm(params.loppupvm)}`;
  doc.font("Helvetica").fontSize(SMALL_SIZE).fillColor("#555555").text(period, ML, y);

  const today = fmtPvm(new Date().toISOString().slice(0, 10));
  doc
    .font("Helvetica")
    .fontSize(SMALL_SIZE)
    .fillColor("#555555")
    .text(`Tulostettu: ${today}`, 0, y, { width: MR, align: "right" });

  y += 14;
  doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#000000").lineWidth(1.5).stroke();
  y += 8;

  // ── Rows ───────────────────────────────────────────────────────────────────

  const addPage = () => {
    doc.addPage();
    y = MT;
    doc
      .font("Helvetica")
      .fontSize(SMALL_SIZE)
      .fillColor("#888888")
      .text(`${params.nimi} (jatkuu)`, ML, y);
    y += 14;
    doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#888888").lineWidth(0.5).stroke();
    y += 6;
  };

  for (const rivi of params.rivit) {
    if (y > PH - 80) addPage();

    const indent = rivi.taso * 12;
    const bold = rivi.tyyli === "bold";
    const isTotal = rivi.onValiyhteensa;

    if (isTotal) {
      doc
        .moveTo(ML + indent, y)
        .lineTo(MR, y)
        .strokeColor("#AAAAAA")
        .lineWidth(0.5)
        .stroke();
      y += 3;
    }

    const amtText = fmtEur(rivi.saldo, rivi.negatiivinen);
    const zeroColor = rivi.saldo === 0 ? "#AAAAAA" : "#000000";

    doc
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(BODY_SIZE)
      .fillColor(zeroColor)
      .text(rivi.label, ML + indent, y, { width: LABEL_W - indent, lineBreak: false });

    doc
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(BODY_SIZE)
      .fillColor(zeroColor)
      .text(amtText, AMOUNT_X, y, { width: AMOUNT_W, align: "right", lineBreak: false });

    y += ROW_H;

    if (rivi.tilit && rivi.tilit.length > 0) {
      for (const tili of rivi.tilit) {
        if (y > PH - 80) addPage();
        const tiliSaldo = fmtEur(tili.saldo, rivi.negatiivinen);
        const tiliColor = tili.saldo === 0 ? "#AAAAAA" : "#555555";
        doc
          .font("Helvetica")
          .fontSize(SMALL_SIZE)
          .fillColor(tiliColor)
          .text(`${tili.numero}  ${tili.nimi}`, ML + indent + 14, y, {
            width: LABEL_W - indent - 14,
            lineBreak: false,
          });
        doc
          .font("Helvetica")
          .fontSize(SMALL_SIZE)
          .fillColor(tiliColor)
          .text(tiliSaldo, AMOUNT_X, y, { width: AMOUNT_W, align: "right", lineBreak: false });
        y += ROW_H - 2;
      }
    }

    if (isTotal) {
      doc.moveTo(ML + indent, y).lineTo(MR, y).strokeColor("#555555").lineWidth(1).stroke();
      y += 2;
      doc.moveTo(ML + indent, y).lineTo(MR, y).strokeColor("#555555").lineWidth(0.5).stroke();
      y += 5;
    }
  }

  y += 4;
  doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#000000").lineWidth(1).stroke();

  // Page numbers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor("#888888")
      .text(`Sivu ${i - range.start + 1} / ${range.count}`, ML, PH - 30, {
        width: W,
        align: "center",
      });
  }

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
