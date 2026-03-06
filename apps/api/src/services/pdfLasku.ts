/**
 * pdfLasku — Finnish invoice PDF generator
 *
 * Produces a 2-page A4 PDF:
 *   Page 1 — Invoice content (header, line items, VAT summary, payment footer)
 *   Page 2 — TILISIIRTO GIRERING payment slip with Code 128 barcode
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
const COL = {
  tuote: 185,
  maara: 40,
  ahinta: 60,
  veroton: 65,
  alvp: 35,
  alv: 60,
  yht: 70,
} as const;

const COL_X = {
  tuote: ML,
  maara: ML + COL.tuote,
  ahinta: ML + COL.tuote + COL.maara,
  veroton: ML + COL.tuote + COL.maara + COL.ahinta,
  alvp: ML + COL.tuote + COL.maara + COL.ahinta + COL.veroton,
  alv: ML + COL.tuote + COL.maara + COL.ahinta + COL.veroton + COL.alvp,
  yht: ML + COL.tuote + COL.maara + COL.ahinta + COL.veroton + COL.alvp + COL.alv,
} as const;

const ROW_H = 14; // table row height
const HEADER_FONT_SIZE = 9;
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

// ─── page 1: header (seller + LASKU box) ────────────────────────────────────

function drawPage1Header(doc: Doc, p: LaskuPdfParams): number {
  let y = MT;

  // ── Left: Seller block ──────────────────────────────────────────────────
  doc.font("Helvetica-Bold").fontSize(12).fillColor("#000000").text(p.myyjaNimi, ML, y);
  y += 16;
  if (p.myyjaOsoite) {
    doc.font("Helvetica").fontSize(BODY_FONT_SIZE).text(p.myyjaOsoite, ML, y);
    y += 12;
  }
  if (p.myyjaPostinumero || p.myyjaKaupunki) {
    const cityLine = [p.myyjaPostinumero, p.myyjaKaupunki?.toUpperCase()].filter(Boolean).join(" ");
    doc.font("Helvetica").fontSize(BODY_FONT_SIZE).text(cityLine, ML, y);
    y += 12;
  }

  // ── Right: "L A S K U" + invoice fields box ────────────────────────────
  const RX = 320; // right column start x
  const RW = MR - RX; // right column width

  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor("#000000")
    .text("L A S K U", RX, MT, { width: RW, align: "right" });

  // Fields box
  const BOX_Y = MT + 22;
  const BOX_H = 42;
  doc.rect(RX, BOX_Y, RW, BOX_H).strokeColor(LINE_COLOR).lineWidth(0.5).stroke();

  const fields: [string, string][] = [
    ["Laskunumero", p.tunniste ? `${p.sarja ?? ""}${p.tunniste}` : ""],
    ["Päivämäärä", fmtPvm(p.laskupvm)],
    ["Eräpäivä", fmtPvm(p.erapvm)],
  ];

  let fy = BOX_Y + 5;
  const fLabelW = 70;
  for (const [label, value] of fields) {
    doc.font("Helvetica").fontSize(SMALL_FONT_SIZE).fillColor(LABEL_COLOR).text(label, RX + 4, fy);
    doc
      .font("Helvetica-Bold")
      .fontSize(SMALL_FONT_SIZE)
      .fillColor("#000000")
      .text(value, RX + fLabelW, fy, { width: RW - fLabelW - 4 });
    fy += 11;
  }

  return Math.max(y, BOX_Y + BOX_H) + 8;
}

// ─── page 1: buyer + additional fields ──────────────────────────────────────

function drawBuyerBlock(doc: Doc, p: LaskuPdfParams, startY: number): number {
  const RX = 320;
  const RW = MR - RX;
  let ly = startY; // left column y
  let ry = startY; // right column y

  // ── Left: Buyer ─────────────────────────────────────────────────────────
  if (p.ostajaNimi) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(p.ostajaNimi, ML, ly);
    ly += 14;
  }
  if (p.ostajaOsoite) {
    doc.font("Helvetica").fontSize(BODY_FONT_SIZE).text(p.ostajaOsoite, ML, ly);
    ly += 12;
  }
  if (p.ostajaPostinumero || p.ostajaKaupunki) {
    const cityLine = [p.ostajaPostinumero, p.ostajaKaupunki].filter(Boolean).join(" ");
    doc.font("Helvetica").fontSize(BODY_FONT_SIZE).text(cityLine, ML, ly);
    ly += 12;
  }
  if (p.ostajaAlvtunnus) {
    doc
      .font("Helvetica")
      .fontSize(SMALL_FONT_SIZE)
      .fillColor(LABEL_COLOR)
      .text(`As. y-tunnus ${p.ostajaAlvtunnus}`, ML, ly);
    ly += 10;
  }

  // ── Right: Additional invoice fields ─────────────────────────────────────
  const additionalFields: [string, string][] = [];
  if (p.maksuaika) additionalFields.push(["Maksuehto", `${p.maksuaika} vrk netto`]);
  if (p.viivkorko) additionalFields.push(["Viiv.korko", `${p.viivkorko} %`]);
  if (p.myyjaYtunnus) additionalFields.push(["Y-tunnus", p.myyjaYtunnus]);
  if (p.myyjaAlvtunnus) additionalFields.push(["ALV-tunnus", p.myyjaAlvtunnus]);

  if (additionalFields.length > 0) {
    const BOX_H = additionalFields.length * 11 + 8;
    doc.rect(RX, ry, RW, BOX_H).strokeColor(LINE_COLOR).lineWidth(0.5).stroke();
    let fy = ry + 5;
    const fLabelW = 70;
    for (const [label, value] of additionalFields) {
      doc.font("Helvetica").fontSize(SMALL_FONT_SIZE).fillColor(LABEL_COLOR).text(label, RX + 4, fy);
      doc
        .font("Helvetica-Bold")
        .fontSize(SMALL_FONT_SIZE)
        .fillColor("#000000")
        .text(value, RX + fLabelW, fy, { width: RW - fLabelW - 4 });
      fy += 11;
    }
    ry += BOX_H + 4;
  }

  return Math.max(ly, ry) + 10;
}

// ─── page 1: table ──────────────────────────────────────────────────────────

function drawTableHeader(doc: Doc, y: number) {
  doc.rect(ML, y, W, ROW_H).fillColor("#F0F0F0").fill();
  hLine(doc, y, ML, MR, "#888888");
  hLine(doc, y + ROW_H, ML, MR, "#888888");

  const headers: [string, keyof typeof COL_X, keyof typeof COL, "left" | "right"][] = [
    ["Tuote", "tuote", "tuote", "left"],
    ["Määrä", "maara", "maara", "right"],
    ["A-hinta", "ahinta", "ahinta", "right"],
    ["Veroton", "veroton", "veroton", "right"],
    ["Alv%", "alvp", "alvp", "right"],
    ["Alv", "alv", "alv", "right"],
    ["Yhteensä", "yht", "yht", "right"],
  ];

  for (const [text, xKey, wKey, align] of headers) {
    cell(doc, text, COL_X[xKey], y + 3, COL[wKey], {
      align,
      bold: true,
      size: HEADER_FONT_SIZE,
    });
  }
}

function drawTableRows(
  doc: Doc,
  rivit: LaskuPdfRivi[],
  startY: number
): { y: number } {
  let y = startY;

  for (const r of rivit) {
    // page break safety
    if (y > PH - 160) {
      doc.addPage();
      y = MT;
      drawTableHeader(doc, y);
      y += ROW_H;
    }

    const pohja = r.myyntikpl * r.ahinta;
    const alvAmt = pohja * (r.alvprosentti / 100);
    const yhtAmt = pohja + alvAmt;

    hLine(doc, y + ROW_H);

    cell(doc, r.selite ?? "", COL_X.tuote, y + 3, COL.tuote);
    cell(doc, fmtN(r.myyntikpl), COL_X.maara, y + 3, COL.maara, { align: "right" });
    cell(doc, fmtN(r.ahinta), COL_X.ahinta, y + 3, COL.ahinta, { align: "right" });
    cell(doc, fmtN(pohja), COL_X.veroton, y + 3, COL.veroton, { align: "right" });
    cell(doc, fmtN(r.alvprosentti), COL_X.alvp, y + 3, COL.alvp, { align: "right" });
    cell(doc, fmtN(alvAmt), COL_X.alv, y + 3, COL.alv, { align: "right" });
    cell(doc, fmtN(yhtAmt), COL_X.yht, y + 3, COL.yht, { align: "right" });

    y += ROW_H;
  }

  return { y };
}

// ─── page 1: VAT summary ─────────────────────────────────────────────────────

function drawSummary(
  doc: Doc,
  netto: number,
  alvTotal: number,
  brutto: number,
  alvErittely: Array<{ prosentti: number; pohja: number; alv: number }>,
  y: number
): number {
  // Heavy bottom rule for table
  doc
    .moveTo(ML, y)
    .lineTo(MR, y)
    .strokeColor("#555555")
    .lineWidth(1)
    .stroke();

  y += 8;

  // VAT breakdown box (bottom-right)
  const sumX = COL_X.veroton;
  const sumW = MR - sumX;

  // Header row of summary
  const summaryHeaders: [string, keyof typeof COL_X, keyof typeof COL][] = [
    ["Al-veroton", "veroton", "veroton"],
    ["Alv%", "alvp", "alvp"],
    ["Alv", "alv", "alv"],
    ["Yhteensä", "yht", "yht"],
  ];

  for (const [label, xKey, wKey] of summaryHeaders) {
    cell(doc, label, COL_X[xKey], y, COL[wKey], {
      align: "right",
      bold: true,
      size: SMALL_FONT_SIZE,
      color: LABEL_COLOR,
    });
  }
  y += 12;

  // One summary row per VAT rate
  for (const e of alvErittely) {
    cell(doc, fmtN(e.pohja), COL_X.veroton, y, COL.veroton, { align: "right", size: SMALL_FONT_SIZE });
    cell(doc, fmtN(e.prosentti), COL_X.alvp, y, COL.alvp, { align: "right", size: SMALL_FONT_SIZE });
    cell(doc, fmtN(e.alv), COL_X.alv, y, COL.alv, { align: "right", size: SMALL_FONT_SIZE });
    cell(doc, fmtN(e.pohja + e.alv), COL_X.yht, y, COL.yht, { align: "right", size: SMALL_FONT_SIZE });
    y += 11;
  }

  // If multiple rates, add totals line
  if (alvErittely.length > 1) {
    hLine(doc, y, sumX, MR);
    y += 3;
    cell(doc, fmtN(netto), COL_X.veroton, y, COL.veroton, { align: "right", bold: true, size: SMALL_FONT_SIZE });
    cell(doc, "", COL_X.alvp, y, COL.alvp, { align: "right", size: SMALL_FONT_SIZE });
    cell(doc, fmtN(alvTotal), COL_X.alv, y, COL.alv, { align: "right", bold: true, size: SMALL_FONT_SIZE });
    cell(doc, fmtN(brutto), COL_X.yht, y, COL.yht, { align: "right", bold: true, size: SMALL_FONT_SIZE });
    y += 11;
  }

  y += 6;
  hLine(doc, y, sumX, MR);
  y += 8;

  return y;
}

// ─── page 1: footer ──────────────────────────────────────────────────────────

function drawPage1Footer(doc: Doc, p: LaskuPdfParams, y: number) {
  // Payment info line: Eräpäivä + Pankkiviite
  hLine(doc, y, ML, MR, "#888888");
  y += 8;

  doc
    .font("Helvetica-Bold")
    .fontSize(SMALL_FONT_SIZE)
    .fillColor(LABEL_COLOR)
    .text("Eräpäivä", ML, y);
  doc
    .font("Helvetica-Bold")
    .fontSize(SMALL_FONT_SIZE)
    .fillColor(LABEL_COLOR)
    .text("Pankkiviite", ML + 80, y);

  y += 12;

  doc
    .font("Helvetica-Bold")
    .fontSize(BODY_FONT_SIZE)
    .fillColor("#000000")
    .text(fmtPvm(p.erapvm), ML, y);

  const viiteFormatted = p.viite ? formatoiViite(p.viite) : "";
  doc
    .font("Helvetica-Bold")
    .fontSize(BODY_FONT_SIZE)
    .fillColor("#000000")
    .text(viiteFormatted, ML + 80, y);
}

// ─── page 2: TILISIIRTO GIRERING ─────────────────────────────────────────────

async function drawTilisiirto(
  doc: Doc,
  p: LaskuPdfParams,
  brutto: number,
  barcodeImg: Buffer | null
) {
  // Re-draw compact header on page 2
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor("#000000")
    .text(p.myyjaNimi, ML, MT);
  const addrParts = [p.myyjaOsoite, [p.myyjaPostinumero, p.myyjaKaupunki?.toUpperCase()].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  doc.font("Helvetica").fontSize(SMALL_FONT_SIZE).fillColor(LABEL_COLOR).text(addrParts, ML, MT + 14);

  doc
    .font("Helvetica-Bold")
    .fontSize(14)
    .fillColor("#000000")
    .text("L A S K U", 0, MT, { width: MR, align: "right" });

  // Seller contact block (right side, below LASKU)
  const contactLines = [
    p.myyjaPuhelin ? `puh. ${p.myyjaPuhelin}` : null,
    p.myyjaEmail ?? null,
    p.myyjaYtunnus ? `Y-tunnus ${p.myyjaYtunnus}` : null,
  ].filter(Boolean) as string[];

  let cy = MT + 14;
  for (const line of contactLines) {
    doc
      .font("Helvetica")
      .fontSize(SMALL_FONT_SIZE)
      .fillColor(LABEL_COLOR)
      .text(line, 0, cy, { width: MR, align: "right" });
    cy += 10;
  }

  // ── TILISIIRTO box ────────────────────────────────────────────────────────
  // Positioned in the bottom ~280pt of the page
  const SLIP_Y = PH - 285;
  const SLIP_H = 255;

  // Outer border
  doc.rect(0, SLIP_Y, PW, SLIP_H).strokeColor("#000000").lineWidth(0.5).stroke();

  // Dashed cut line above the slip
  hLine(doc, SLIP_Y - 2, 0, PW, "#888888", 3);
  doc
    .font("Helvetica")
    .fontSize(6)
    .fillColor(LABEL_COLOR)
    .text("✂", PW / 2 - 4, SLIP_Y - 8);

  // Title "TILISIIRTO   GIRERING" split across columns
  const SLIP_TITLE_Y = SLIP_Y + 5;
  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor("#000000")
    .text("TILISIIRTO", 4, SLIP_TITLE_Y);
  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor("#000000")
    .text("GIRERING", PW / 2 + 4, SLIP_TITLE_Y);

  // Vertical center divider
  const MID_X = PW / 2;
  const ROW1_Y = SLIP_Y + 16; // Saajan tilinro row
  const ROW2_Y = ROW1_Y + 45; // Saaja row
  const ROW3_Y = ROW2_Y + 40; // Maksaja row
  const ROW4_Y = ROW3_Y + 70; // Tililtä row
  const ROW5_Y = ROW4_Y + 30; // Eräpäivä row
  const BARCODE_Y = SLIP_Y + SLIP_H;

  // Horizontal dividers
  for (const divY of [ROW1_Y, ROW2_Y, ROW3_Y, ROW4_Y, ROW5_Y]) {
    doc.moveTo(0, divY).lineTo(PW, divY).strokeColor("#888888").lineWidth(0.3).stroke();
  }
  // Vertical divider
  doc.moveTo(MID_X, ROW1_Y).lineTo(MID_X, ROW5_Y + 30).strokeColor("#888888").lineWidth(0.3).stroke();

  const SL = 6; // slip left padding
  const SR = MID_X + 6; // slip right col padding

  // ── Row 1: Saajan tilinro (left) + BIC (right) ───────────────────────────
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Saajan", SL, SLIP_Y + 17);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("tilinro", SL, SLIP_Y + 23);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Mottag.", SL, SLIP_Y + 29);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("kontonr", SL, SLIP_Y + 35);

  const ibanFormatted = p.myyjaIban
    ? p.myyjaIban.replace(/(.{4})/g, "$1 ").trim()
    : "";
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#000000")
    .text(ibanFormatted, SL + 30, SLIP_Y + 22, { width: MID_X - SL - 35 });

  // BIC on the right
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("BIC", SR, SLIP_Y + 17);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000").text(p.myyjaBic ?? "", SR, SLIP_Y + 27);

  // ── Row 2: Saaja (left=recipient name) + Päivämäärä/Laskunumero (right) ──
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Saaja", SL, ROW1_Y + 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Mottagare", SL, ROW1_Y + 9);
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#000000")
    .text(p.myyjaNimi, SL, ROW1_Y + 20, { width: MID_X - SL - 6 });

  // Päivämäärä + Laskunumero labels on right
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Päivämäärä", SR, ROW1_Y + 3);
  doc
    .font("Helvetica").fontSize(6).fillColor(LABEL_COLOR)
    .text("Laskunumero", SR + 60, ROW1_Y + 3);
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#000000")
    .text(fmtPvm(p.laskupvm), SR, ROW1_Y + 12);
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#000000")
    .text(p.tunniste ? `${p.sarja ?? ""}${p.tunniste}` : "", SR + 60, ROW1_Y + 12);

  // ── Row 3: Maksaja/Betalare (left) + Allekirjoitus (right) ──────────────
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Maksaja", SL, ROW2_Y + 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Betalare", SL, ROW2_Y + 9);

  const buyerLines = [
    p.ostajaNimi ?? "",
    p.ostajaOsoite ?? "",
    [p.ostajaPostinumero, p.ostajaKaupunki].filter(Boolean).join(" "),
  ].filter(Boolean);

  let buyerY = ROW2_Y + 20;
  for (const line of buyerLines) {
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#000000")
      .text(line, SL, buyerY, { width: MID_X - SL - 6 });
    buyerY += 11;
  }

  doc
    .font("Helvetica")
    .fontSize(6)
    .fillColor(LABEL_COLOR)
    .text("Allekirjoitus", SR, ROW2_Y + 3);
  doc
    .font("Helvetica")
    .fontSize(6)
    .fillColor(LABEL_COLOR)
    .text("Underscrift", SR, ROW2_Y + 9);

  // ── Row 4: Tililtä (left) + Viitenro (right) ─────────────────────────────
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Tililtä", SL, ROW3_Y + 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Från konto", SL, ROW3_Y + 9);

  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Viitenro", SR, ROW3_Y + 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Ref.nr", SR, ROW3_Y + 9);

  const viiteFormatted = p.viite ? formatoiViite(p.viite) : "";
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#000000")
    .text(viiteFormatted, SR, ROW3_Y + 18, { width: MID_X - 10 });

  // ── Row 5: Eräpäivä (left) + Euro (right) ────────────────────────────────
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Eräpäivä", SL, ROW4_Y + 3);
  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Förf.dag", SL, ROW4_Y + 9);
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#000000")
    .text(fmtPvm(p.erapvm), SL, ROW4_Y + 18);

  doc.font("Helvetica").fontSize(6).fillColor(LABEL_COLOR).text("Euro", SR, ROW4_Y + 3);
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#000000")
    .text(fmtN(brutto), SR, ROW4_Y + 16, { width: MID_X - 10, align: "right" });

  // ── Barcode ───────────────────────────────────────────────────────────────
  if (barcodeImg) {
    const BARCODE_HEIGHT = 25;
    const BARCODE_PAD = 4;

    // Label above barcode
    doc
      .font("Helvetica")
      .fontSize(6)
      .fillColor(LABEL_COLOR)
      .text("Virtuaaliviivakodi / Virtuell streckkod", SL, BARCODE_Y + BARCODE_PAD);

    doc.image(barcodeImg, SL, BARCODE_Y + BARCODE_PAD + 8, {
      width: PW - SL * 2,
      height: BARCODE_HEIGHT,
    });

    // Human-readable barcode string below
    if (p.myyjaIban && p.viite && p.erapvm) {
      const barcodeStr = buildVirtuaaliviivakodi({
        iban: p.myyjaIban,
        summa: brutto,
        viite: p.viite,
        erapvm: p.erapvm,
      });
      doc
        .font("Courier")
        .fontSize(7)
        .fillColor(LABEL_COLOR)
        .text(barcodeStr, SL, BARCODE_Y + BARCODE_PAD + BARCODE_HEIGHT + 10, {
          width: PW - SL * 2,
          align: "center",
        });
    }
  }
}

// ─── main entry point ────────────────────────────────────────────────────────

export async function buildLaskuPdf(params: LaskuPdfParams): Promise<Buffer> {
  // Pre-compute totals
  let netto = 0;
  let alvTotal = 0;
  const alvMap = new Map<number, { pohja: number; alv: number }>();

  for (const r of params.rivit) {
    const pohja = r.myyntikpl * r.ahinta;
    const alvAmt = pohja * (r.alvprosentti / 100);
    netto += pohja;
    alvTotal += alvAmt;
    const prev = alvMap.get(r.alvprosentti) ?? { pohja: 0, alv: 0 };
    alvMap.set(r.alvprosentti, { pohja: prev.pohja + pohja, alv: prev.alv + alvAmt });
  }
  const brutto = netto + alvTotal;
  const alvErittely = [...alvMap.entries()]
    .sort(([a], [b]) => a - b)
    .map(([p, v]) => ({ prosentti: p, ...v }));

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

  // Create PDF document
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));

  // ── Page 1 ────────────────────────────────────────────────────────────────
  let y = drawPage1Header(doc, params);
  y = drawBuyerBlock(doc, params, y);

  hLine(doc, y, ML, MR, "#888888", 0);
  y += 8;

  drawTableHeader(doc, y);
  y += ROW_H;

  const { y: afterTable } = drawTableRows(doc, params.rivit, y);
  y = afterTable;

  y = drawSummary(doc, netto, alvTotal, brutto, alvErittely, y);

  drawPage1Footer(doc, params, y);

  // ── Page 2: TILISIIRTO ────────────────────────────────────────────────────
  doc.addPage();
  await drawTilisiirto(doc, params, brutto, barcodeImg);

  // Collect buffer
  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
