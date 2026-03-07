/**
 * pdfLasku — Finnish invoice PDF generator
 *
 * Produces a single-page A4 PDF:
 *   Invoice body (header, 5-column line items table, VAT summary) in top ~520pt
 *   Seller identity bar (email | Business ID | VAT number)
 *   CREDIT TRANSFER payment slip (~210pt) with rotated label, IBAN/BIC, Ref. No, Due date
 *   Code 128 barcode + disclaimer at the very bottom
 *
 * Finnish virtual barcode (virtuaaliviivakodi) version 4 — 52 characters:
 *   4 + BBAN(16) + EUR(6) + CENTS(2) + 0 + VIITE(20) + ERAPVM(6=YYMMDD)
 *
 * Reference: Finanssiala ry pankkiviivakoodi specification
 */
import PDFDocument from "pdfkit";
import bwipjs from "bwip-js";

// ─── helpers ────────────────────────────────────────────────────────────────

/** ISO date → Finnish dd.mm.yyyy */
function fmtPvm(iso?: string | null): string {
  if (!iso) return "";
  const [y = "", m = "", d = ""] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/** Number → Finnish locale 1 000,00 */
function fmtN(n: number): string {
  return n.toLocaleString("fi-FI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Format viite with spaces in groups of 5 from the right: 23 05170 21318 20072 */
export function formatoiViite(viite: string): string {
  const d = viite.replace(/\s/g, "");
  if (!d) return "";
  const groups: string[] = [];
  let i = d.length;
  while (i > 0) {
    const s = Math.max(0, i - 5);
    groups.unshift(d.slice(s, i));
    i = s;
  }
  return groups.join(" ");
}

/**
 * Finnish payment virtual barcode (version 4, 52 chars).
 * Format: 4 + BBAN(16) + EUR(6) + CENTS(2) + 0 + VIITE(20) + YYMMDD(6)
 */
export function buildVirtuaaliviivakodi(p: {
  iban: string; // e.g. "FI38 4108 0013 2304 98"
  summa: number; // euros including cents (float)
  viite: string; // with or without spaces
  erapvm: string; // ISO "YYYY-MM-DD"
}): string {
  const bban = p.iban.replace(/\s/g, "").replace(/^FI/i, ""); // 16 digits
  const totalCents = Math.round(p.summa * 100);
  const eur = Math.floor(totalCents / 100).toString().padStart(6, "0");
  const cents = (totalCents % 100).toString().padStart(2, "0");
  const v = p.viite.replace(/\s/g, "").padStart(20, "0");
  const [y = "00", m = "00", d = "00"] = p.erapvm.split("-");
  return `4${bban}${eur}${cents}0${v}${y.slice(2)}${m}${d}`;
}

// ─── types ──────────────────────────────────────────────────────────────────

export interface LaskuPdfRivi {
  selite?: string | null;
  myyntikpl: number;
  ahinta: number;
  alvprosentti: number;
}

export interface LaskuPdfParams {
  tunniste?: number | null;
  sarja?: string | null;
  laskupvm?: string | null;
  erapvm?: string | null;
  viite?: string | null;
  otsikko?: string | null;
  rivit: LaskuPdfRivi[];
  // Seller (myyjä)
  myyjaNimi: string;
  myyjaOsoite?: string | null | undefined;
  myyjaPostinumero?: string | null | undefined;
  myyjaKaupunki?: string | null | undefined;
  myyjaYtunnus?: string | null | undefined;
  myyjaAlvtunnus?: string | null | undefined;
  myyjaPuhelin?: string | null | undefined;
  myyjaEmail?: string | null | undefined;
  myyjaIban?: string | null | undefined;
  myyjaBic?: string | null | undefined;
  maksuaika?: string | null | undefined; // e.g. "14"
  viivkorko?: string | null | undefined;
  // Buyer (ostaja)
  ostajaNimi?: string | null | undefined;
  ostajaOsoite?: string | null | undefined;
  ostajaPostinumero?: string | null | undefined;
  ostajaKaupunki?: string | null | undefined;
  ostajaAlvtunnus?: string | null | undefined;
}

// ─── constants ──────────────────────────────────────────────────────────────

const PW = 595.28; // A4 width pt
const PH = 841.89; // A4 height pt
const ML = 40; // left margin
const MR = PW - 40; // right edge
const W = MR - ML; // usable width (515.28)
const MT = 40; // top margin

// Table column widths (sum = W = 515)
const COL = { nimi: 240, ahinta: 80, maara: 40, alvp: 60, yht: 95 } as const;

const COL_X = {
  nimi:   ML,
  ahinta: ML + 240,
  maara:  ML + 320,
  alvp:   ML + 360,
  yht:    ML + 420,
} as const;

// Fixed bottom positions (measured from top, anchored from page bottom)
const BARCODE_TOP     = PH - 75;          // ≈ 767 — barcode image top
const SLIP_H          = 210;
const SLIP_Y          = BARCODE_TOP - SLIP_H;  // ≈ 557 — credit transfer slip top
const CUT_Y           = SLIP_Y - 8;       // ≈ 549 — dashed cut line
const IDENTITY_Y      = CUT_Y - 14;       // ≈ 535 — seller identity bar text
const IDENTITY_LINE_Y = IDENTITY_Y - 8;   // ≈ 527 — solid rule above identity bar

const ROW_H = 14; // table row height
const BODY_FONT_SIZE = 9;
const SMALL_FONT_SIZE = 8;
const LABEL_COLOR = "#555555";
const LINE_COLOR = "#AAAAAA";

// ─── drawing utilities ──────────────────────────────────────────────────────

type Doc = PDFKit.PDFDocument;

function hLine(doc: Doc, y: number, x1 = ML, x2 = MR, color = LINE_COLOR, dash?: number) {
  doc.save();
  if (dash) doc.dash(dash, { space: dash });
  doc.moveTo(x1, y).lineTo(x2, y).strokeColor(color).lineWidth(0.5).stroke();
  doc.restore();
}

function cell(
  doc: Doc,
  text: string,
  x: number,
  y: number,
  w: number,
  opts: { align?: "left" | "right" | "center"; bold?: boolean; size?: number; color?: string } = {}
) {
  const { align = "left", bold = false, size = BODY_FONT_SIZE, color = "#000000" } = opts;
  doc
    .font(bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(size)
    .fillColor(color)
    .text(text, x + 2, y, { width: w - 4, align, lineBreak: false });
}

// ─── header: seller (top-left) + buyer (mid-left) + INVOICE box (right) ────

function drawHeader(doc: Doc, p: LaskuPdfParams): number {
  let leftY = MT;

  // Seller block (top-left)
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#000000").text(p.myyjaNimi, ML, leftY);
  leftY += 14;
  if (p.myyjaOsoite) {
    doc.font("Helvetica").fontSize(9).fillColor("#000000").text(p.myyjaOsoite, ML, leftY);
    leftY += 12;
  }
  if (p.myyjaPostinumero || p.myyjaKaupunki) {
    const cityLine = [p.myyjaPostinumero, p.myyjaKaupunki?.toUpperCase()].filter(Boolean).join(" ");
    doc.font("Helvetica").fontSize(9).fillColor("#000000").text(cityLine, ML, leftY);
    leftY += 12;
  }
  leftY += 10; // gap between seller and buyer

  // Buyer block (left, below seller)
  if (p.ostajaNimi) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(p.ostajaNimi, ML, leftY);
    leftY += 14;
  }
  if (p.ostajaOsoite) {
    doc.font("Helvetica").fontSize(9).fillColor("#000000").text(p.ostajaOsoite, ML, leftY);
    leftY += 12;
  }
  if (p.ostajaPostinumero || p.ostajaKaupunki) {
    const cityLine = [p.ostajaPostinumero, p.ostajaKaupunki].filter(Boolean).join(" ");
    doc.font("Helvetica").fontSize(9).fillColor("#000000").text(cityLine, ML, leftY);
    leftY += 12;
  }

  // Right: "INVOICE" + "1(1)"
  const RX = 300;
  const RW = MR - RX;
  doc.font("Helvetica-Bold").fontSize(16).fillColor("#000000").text("INVOICE", RX, MT, { width: RW * 0.6 });
  doc.font("Helvetica").fontSize(9).fillColor("#555555").text("1(1)", RX + RW * 0.6, MT + 5, { width: RW * 0.4, align: "right" });

  // 7-field metadata box
  const BOX_Y = MT + 22;
  const fields: [string, string][] = [
    ["Invoice number",          p.tunniste ? `${p.sarja ?? ""}${p.tunniste}` : ""],
    ["Reference number",        p.viite ? formatoiViite(p.viite) : ""],
    ["Invoice date",            fmtPvm(p.laskupvm)],
    ["Due date",                fmtPvm(p.erapvm)],
    ["Payment terms",           p.maksuaika ? `${p.maksuaika} days net` : ""],
    ["Penalty interest",        p.viivkorko ? `${p.viivkorko} %` : ""],
    ["Customer's business ID",  p.ostajaAlvtunnus ?? ""],
  ];
  const BOX_H = fields.length * 11 + 8;
  doc.rect(RX, BOX_Y, RW, BOX_H).strokeColor(LINE_COLOR).lineWidth(0.5).stroke();
  let fy = BOX_Y + 5;
  const fLW = 120; // label column width inside box
  for (const [label, value] of fields) {
    doc.font("Helvetica").fontSize(8).fillColor(LABEL_COLOR).text(label, RX + 4, fy);
    doc.font("Helvetica").fontSize(8).fillColor("#000000").text(value, RX + fLW, fy, { width: RW - fLW - 4 });
    fy += 11;
  }

  return Math.max(leftY, BOX_Y + BOX_H) + 12;
}

// ─── 5-column table with per-item subtotal + VAT sub-rows ───────────────────

function drawTable(doc: Doc, rivit: LaskuPdfRivi[], startY: number): number {
  // Header row
  doc.rect(ML, startY, W, ROW_H).fillColor("#F0F0F0").fill();
  hLine(doc, startY, ML, MR, "#888888");
  hLine(doc, startY + ROW_H, ML, MR, "#888888");

  cell(doc, "Name",         COL_X.nimi,   startY + 3, COL.nimi,   { bold: true, size: 9 });
  cell(doc, "Unit price \u20ac", COL_X.ahinta, startY + 3, COL.ahinta, { bold: true, size: 9, align: "right" });
  cell(doc, "Qty",          COL_X.maara,  startY + 3, COL.maara,  { bold: true, size: 9, align: "right" });
  cell(doc, "VAT %",        COL_X.alvp,   startY + 3, COL.alvp,   { bold: true, size: 9, align: "right" });
  cell(doc, "Total \u20ac", COL_X.yht,    startY + 3, COL.yht,    { bold: true, size: 9, align: "right" });

  let y = startY + ROW_H;
  for (let i = 0; i < rivit.length; i++) {
    const r = rivit[i]!;
    const pohja  = r.myyntikpl * r.ahinta;
    const alvAmt = pohja * (r.alvprosentti / 100);

    // Main row
    cell(doc, `${i + 1}.  ${r.selite ?? ""}`, COL_X.nimi,   y + 3, COL.nimi);
    cell(doc, fmtN(r.ahinta),                 COL_X.ahinta, y + 3, COL.ahinta, { align: "right" });
    cell(doc, fmtN(r.myyntikpl),              COL_X.maara,  y + 3, COL.maara,  { align: "right" });
    cell(doc, fmtN(r.alvprosentti),           COL_X.alvp,   y + 3, COL.alvp,   { align: "right" });
    cell(doc, fmtN(pohja),                    COL_X.yht,    y + 3, COL.yht,    { align: "right" });
    y += ROW_H;

    // Sub-row: Subtotal
    cell(doc, "Subtotal",  COL_X.alvp, y + 2, COL.alvp, { align: "right", size: 8, color: LABEL_COLOR });
    cell(doc, fmtN(pohja), COL_X.yht,  y + 2, COL.yht,  { align: "right", size: 8 });
    y += 11;

    // Sub-row: VAT X%
    cell(doc, `VAT ${fmtN(r.alvprosentti)}%`, COL_X.alvp, y + 2, COL.alvp, { align: "right", size: 8, color: LABEL_COLOR });
    cell(doc, fmtN(alvAmt),                   COL_X.yht,  y + 2, COL.yht,  { align: "right", size: 8 });
    y += 11;

    hLine(doc, y); // separator between items
  }
  return y;
}

// ─── 3-row summary (excl VAT / VAT total / Total to pay) ────────────────────

function drawSummary(doc: Doc, netto: number, alvTotal: number, brutto: number, y: number): number {
  // Heavy rule below table
  doc.moveTo(ML, y).lineTo(MR, y).strokeColor("#555555").lineWidth(1).stroke();
  y += 10;

  const LABEL_X = MR - 180;
  const VAL_X   = MR - 80;
  const VAL_W   = 80;

  const rows: [string, number, boolean][] = [
    ["Total excluding VAT \u20ac", netto,    false],
    ["VAT total \u20ac",           alvTotal, false],
    ["Total to pay \u20ac",        brutto,   true ],
  ];
  for (const [label, val, bold] of rows) {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9)
       .fillColor(bold ? "#000000" : LABEL_COLOR)
       .text(label, LABEL_X, y, { width: 100, align: "right" });
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9)
       .fillColor("#000000")
       .text(fmtN(val), VAL_X, y, { width: VAL_W, align: "right" });
    y += 13;
  }
  return y;
}

// ─── seller identity bar + dashed cut line ──────────────────────────────────

function drawIdentityBar(doc: Doc, p: LaskuPdfParams) {
  // Solid rule above identity text
  hLine(doc, IDENTITY_LINE_Y, 0, PW, "#000000");

  const parts = [
    p.myyjaEmail ?? null,
    p.myyjaYtunnus ? `Business ID: ${p.myyjaYtunnus}` : null,
    p.myyjaAlvtunnus ? `VAT number: ${p.myyjaAlvtunnus}` : null,
  ].filter(Boolean).join("     ");

  doc.font("Helvetica").fontSize(8).fillColor(LABEL_COLOR)
     .text(parts, 0, IDENTITY_Y, { width: PW, align: "center" });

  // Dashed cut line
  hLine(doc, CUT_Y, 0, PW, "#888888", 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("\u2702", PW / 2 - 4, CUT_Y - 8);
}

// ─── CREDIT TRANSFER slip (single-page, fixed bottom position) ──────────────

function drawCreditTransfer(doc: Doc, p: LaskuPdfParams, brutto: number) {
  // Outer border
  doc.rect(0, SLIP_Y, PW, SLIP_H).strokeColor("#000000").lineWidth(0.5).stroke();

  // Column geometry
  const CT_COL_W    = 25;   // "CREDIT TRANSFER" rotated text column
  const LABEL_COL_W = 90;   // left labels column width
  const CONTENT_X   = CT_COL_W + LABEL_COL_W;

  // Row boundaries
  const R1Y = SLIP_Y;           // IBAN row start
  const R2Y = R1Y + 45;         // Recipient row start
  const R3Y = R2Y + 50;         // Payer row start
  const R4Y = R3Y + 65;         // Signature/Ref row start
  const R5Y = R4Y + 30;         // Account/Due date row start

  // Horizontal dividers
  for (const ry of [R2Y, R3Y, R4Y, R5Y]) {
    doc.moveTo(CT_COL_W, ry).lineTo(PW, ry).strokeColor("#888888").lineWidth(0.3).stroke();
  }
  // Vertical divider between label and content
  doc.moveTo(CONTENT_X, R1Y).lineTo(CONTENT_X, SLIP_Y + SLIP_H).strokeColor("#888888").lineWidth(0.3).stroke();
  // BIC divider (row 1 only)
  const BIC_X = PW / 2 + 60;
  doc.moveTo(BIC_X, R1Y).lineTo(BIC_X, R2Y).strokeColor("#888888").lineWidth(0.3).stroke();
  // Ref No divider (rows 4–5)
  const REF_X = PW / 2 + 30;
  doc.moveTo(REF_X, R4Y).lineTo(REF_X, SLIP_Y + SLIP_H).strokeColor("#888888").lineWidth(0.3).stroke();
  // Euro divider (row 5)
  const EUR_X = REF_X + 80;
  doc.moveTo(EUR_X, R5Y).lineTo(EUR_X, SLIP_Y + SLIP_H).strokeColor("#888888").lineWidth(0.3).stroke();

  // Rotated "CREDIT TRANSFER" text
  const ctCX = CT_COL_W / 2;
  const ctCY = SLIP_Y + SLIP_H / 2;
  doc.save();
  doc.rotate(-90, { origin: [ctCX, ctCY] });
  doc.font("Helvetica-Bold").fontSize(7).fillColor("#000000")
     .text("CREDIT TRANSFER", ctCX - 30, ctCY - 3, { width: 60, align: "center" });
  doc.restore();

  const SL = CONTENT_X + 4; // content left padding

  // Row 1: IBAN + BIC
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR)
     .text("Recipient's\naccount\nnumber", CT_COL_W + 3, R1Y + 3, { width: LABEL_COL_W - 6 });
  const ibanFmt = p.myyjaIban ? p.myyjaIban.replace(/(.{4})/g, "$1 ").trim() : "";
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(ibanFmt, SL, R1Y + 18);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("BIC", BIC_X + 4, R1Y + 3);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(p.myyjaBic ?? "", BIC_X + 4, R1Y + 18);

  // Row 2: Recipient = seller
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Recipient", CT_COL_W + 3, R2Y + 3);
  doc.font("Helvetica").fontSize(9).fillColor("#000000").text(p.myyjaNimi, SL, R2Y + 14);
  const sellerAddr = [
    p.myyjaOsoite,
    [p.myyjaPostinumero, p.myyjaKaupunki?.toUpperCase()].filter(Boolean).join(" "),
  ].filter(Boolean).join("\n");
  doc.font("Helvetica").fontSize(8).fillColor("#000000").text(sellerAddr, SL, R2Y + 26);

  // Row 3: Payer = buyer
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR)
     .text("Payer's name\nand address", CT_COL_W + 3, R3Y + 3, { width: LABEL_COL_W - 6 });
  const buyerLines = [
    p.ostajaNimi ?? "",
    p.ostajaOsoite ?? "",
    [p.ostajaPostinumero, p.ostajaKaupunki].filter(Boolean).join(" "),
  ].filter(Boolean).join("\n");
  doc.font("Helvetica").fontSize(8).fillColor("#000000").text(buyerLines, SL, R3Y + 14);

  // Row 4: Signature | Ref. No + viite
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Signature", CT_COL_W + 3, R4Y + 3);
  doc.moveTo(SL, R4Y + 22).lineTo(REF_X - 4, R4Y + 22).strokeColor("#888888").lineWidth(0.3).stroke();
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Ref. No", REF_X + 4, R4Y + 3);
  const viiteFmt = p.viite ? formatoiViite(p.viite) : "";
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(viiteFmt, REF_X + 4, R4Y + 13);

  // Row 5: From account no | Due date | Euro + amount
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("From account no", CT_COL_W + 3, R5Y + 3);
  doc.moveTo(SL, R5Y + 20).lineTo(REF_X - 4, R5Y + 20).strokeColor("#888888").lineWidth(0.3).stroke();
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Due date", REF_X + 4, R5Y + 3);
  doc.font("Helvetica").fontSize(9).fillColor("#000000").text(fmtPvm(p.erapvm), REF_X + 4, R5Y + 13);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Euro", EUR_X + 4, R5Y + 3);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(fmtN(brutto), EUR_X + 4, R5Y + 13);
}

// ─── main entry point ────────────────────────────────────────────────────────

export async function buildLaskuPdf(params: LaskuPdfParams): Promise<Buffer> {
  // Pre-compute totals
  let netto = 0;
  let alvTotal = 0;

  for (const r of params.rivit) {
    const pohja = r.myyntikpl * r.ahinta;
    const alvAmt = pohja * (r.alvprosentti / 100);
    netto += pohja;
    alvTotal += alvAmt;
  }
  const brutto = netto + alvTotal;

  // Pre-generate barcode (async, before doc is created)
  let barcodeImg: Buffer | null = null;
  if (params.myyjaIban && params.viite && params.erapvm) {
    const barcodeStr = buildVirtuaaliviivakodi({
      iban: params.myyjaIban,
      summa: brutto,
      viite: params.viite,
      erapvm: params.erapvm,
    });
    try {
      barcodeImg = await bwipjs.toBuffer({
        bcid: "code128",
        text: barcodeStr,
        scale: 2,
        height: 12,
        includetext: false,
      });
    } catch {
      // barcode generation failed — continue without it
    }
  }

  // Create PDF document (single page)
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));

  // Invoice header (seller + buyer on left, INVOICE + metadata box on right)
  let y = drawHeader(doc, params);

  hLine(doc, y, ML, MR, "#888888");
  y += 8;

  // 5-column table with per-item subtotal + VAT sub-rows
  y = drawTable(doc, params.rivit, y);

  // 3-row right-aligned summary
  y = drawSummary(doc, netto, alvTotal, brutto, y);

  // Seller identity bar + dashed cut line (fixed bottom positions)
  drawIdentityBar(doc, params);

  // CREDIT TRANSFER slip (fixed bottom position)
  drawCreditTransfer(doc, params, brutto);

  // Barcode + disclaimer at very bottom
  if (barcodeImg) {
    doc.image(barcodeImg, ML, BARCODE_TOP, { width: 250, height: 30 });
  }
  const disclaimer =
    "The payment will be cleared for the recipient in accordance with the General " +
    "terms for payment transmission and only on the basis of the account number " +
    "given by the payer";
  doc.font("Helvetica").fontSize(7).fillColor(LABEL_COLOR)
     .text(disclaimer, PW / 2 + 10, BARCODE_TOP, { width: PW / 2 - ML - 10 });

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
