/**
 * Myyntilasku-reitti — myyntilaskujen hallinta
 *
 * GET    /myyntilasku               — lista myyntilaskuista
 * GET    /myyntilasku/:id           — yksittäinen lasku + rivit
 * POST   /myyntilasku               — luo uusi myyntilasku
 * PUT    /myyntilasku/:id           — päivitä lasku + rivit
 * PATCH  /myyntilasku/:id           — muuta tila
 * GET    /myyntilasku/:id/finvoice  — FinVoice 3.0 XML
 * POST   /myyntilasku/:id/laheta    — lähetä lasku (placeholder)
 * GET    /myyntilasku/viite/:pohja  — laske viitenumero
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tosite, rivi, kumppani, asetus } from "../db/schema.js";
import { and, eq, gte, lte, max, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, Oikeus } from "@kitsas/domain";
import { laskeViitenumero } from "../services/viitenumero.js";
import { buildLaskuPdf, formatoiViite } from "../services/pdfLasku.js";

const MYYNTILASKU_TYYPPI = 6;

interface LaskuRiviInput {
  selite?: string;
  myyntikpl: number;
  ahinta: number;
  alvprosentti: number;
  tuote?: number;
}

function buildFinvoiceXml(params: {
  lasku: Record<string, unknown>;
  rivit: LaskuRiviInput[];
  myyjaNimi: string;
  myyjaAlvtunnus: string;
  myyjaIban: string;
  ostajaNimi: string;
  ostajaAlvtunnus: string;
  netto: number;
  alv: number;
  brutto: number;
}): string {
  const { lasku, rivit, myyjaNimi, myyjaAlvtunnus, myyjaIban, ostajaNimi, ostajaAlvtunnus, netto, alv, brutto } = params;
  const laskupvm = (lasku["laskupvm"] ?? lasku["pvm"] ?? "") as string;
  const erapvm = (lasku["erapvm"] ?? "") as string;
  const viite = (lasku["viite"] ?? "") as string;
  const tunniste = (lasku["tunniste"] ?? lasku["id"] ?? 1) as number;

  const pvmFmt = (d: string) => d.replace(/-/g, "");

  const rivitXml = rivit
    .map(
      (r, i) => `  <InvoiceRow>
    <RowPositionIdentifier>${i + 1}</RowPositionIdentifier>
    <ArticleName>${escXml(r.selite ?? "")}</ArticleName>
    <DeliveredQuantity QuantityUnitCode="kpl">${r.myyntikpl}</DeliveredQuantity>
    <UnitPriceAmount AmountCurrencyIdentifier="EUR">${r.ahinta.toFixed(2)}</UnitPriceAmount>
    <RowVatRatePercent>${r.alvprosentti}</RowVatRatePercent>
    <RowVatExcludedAmount AmountCurrencyIdentifier="EUR">${(r.myyntikpl * r.ahinta).toFixed(2)}</RowVatExcludedAmount>
    <RowVatAmount AmountCurrencyIdentifier="EUR">${(r.myyntikpl * r.ahinta * r.alvprosentti / 100).toFixed(2)}</RowVatAmount>
    <RowAmount AmountCurrencyIdentifier="EUR">${(r.myyntikpl * r.ahinta * (1 + r.alvprosentti / 100)).toFixed(2)}</RowAmount>
  </InvoiceRow>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<Finvoice Version="3.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <MessageTransmissionDetails>
    <MessageSenderDetails>
      <FromIdentifier>${escXml(myyjaAlvtunnus)}</FromIdentifier>
      <FromIntermediator>KITSASWEB</FromIntermediator>
    </MessageSenderDetails>
    <MessageReceiverDetails>
      <ToIdentifier>${escXml(ostajaAlvtunnus)}</ToIdentifier>
    </MessageReceiverDetails>
    <MessageDetails>
      <MessageIdentifier>INV${tunniste}</MessageIdentifier>
      <MessageTimeStamp>${new Date().toISOString()}</MessageTimeStamp>
    </MessageDetails>
  </MessageTransmissionDetails>
  <SellerPartyDetails>
    <SellerPartyIdentifier>${escXml(myyjaAlvtunnus)}</SellerPartyIdentifier>
    <SellerOrganisationName>${escXml(myyjaNimi)}</SellerOrganisationName>
  </SellerPartyDetails>
  <SellerInformationDetails>
    <SellerBankDetails>
      <SellerAccountID IdentificationSchemeName="IBAN">${escXml(myyjaIban)}</SellerAccountID>
    </SellerBankDetails>
  </SellerInformationDetails>
  <BuyerPartyDetails>
    <BuyerPartyIdentifier>${escXml(ostajaAlvtunnus)}</BuyerPartyIdentifier>
    <BuyerOrganisationName>${escXml(ostajaNimi)}</BuyerOrganisationName>
  </BuyerPartyDetails>
  <InvoiceDetails>
    <InvoiceTypeCode>INV01</InvoiceTypeCode>
    <InvoiceTypeText>Invoice</InvoiceTypeText>
    <OriginCode>Original</OriginCode>
    <InvoiceNumber>${tunniste}</InvoiceNumber>
    <InvoiceDate Format="CCYYMMDD">${pvmFmt(laskupvm)}</InvoiceDate>
    <InvoiceDueDate Format="CCYYMMDD">${pvmFmt(erapvm)}</InvoiceDueDate>
    <PaymentReference>${escXml(viite)}</PaymentReference>
    <InvoiceTotalVatExcludedAmount AmountCurrencyIdentifier="EUR">${netto.toFixed(2)}</InvoiceTotalVatExcludedAmount>
    <InvoiceTotalVatAmount AmountCurrencyIdentifier="EUR">${alv.toFixed(2)}</InvoiceTotalVatAmount>
    <InvoiceTotalVatIncludedAmount AmountCurrencyIdentifier="EUR">${brutto.toFixed(2)}</InvoiceTotalVatIncludedAmount>
  </InvoiceDetails>
${rivitXml}
  <EpiDetails>
    <EpiIdentificationDetails>
      <EpiDate Format="CCYYMMDD">${pvmFmt(erapvm)}</EpiDate>
      <EpiReference>${escXml(viite)}</EpiReference>
    </EpiIdentificationDetails>
    <EpiPartyDetails>
      <EpiAccountID IdentificationSchemeName="IBAN">${escXml(myyjaIban)}</EpiAccountID>
    </EpiPartyDetails>
    <EpiPaymentInstructionDetails>
      <EpiPaymentInstructionId>NON</EpiPaymentInstructionId>
      <EpiPaymentRequestedDueDate Format="CCYYMMDD">${pvmFmt(erapvm)}</EpiPaymentRequestedDueDate>
      <EpiRemittanceInfoIdentifier IdentificationSchemeName="SPY">${escXml(viite)}</EpiRemittanceInfoIdentifier>
      <EpiInstructedAmount AmountCurrencyIdentifier="EUR">${brutto.toFixed(2)}</EpiInstructedAmount>
    </EpiPaymentInstructionDetails>
  </EpiDetails>
</Finvoice>`;
}

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function laskeYhteensa(rivitData: LaskuRiviInput[]) {
  let netto = 0;
  let alv = 0;
  for (const r of rivitData) {
    const rNetto = r.myyntikpl * r.ahinta;
    netto += rNetto;
    alv += rNetto * (r.alvprosentti / 100);
  }
  return { netto, alv, brutto: netto + alv };
}

export const myyntilaskutRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.LASKU_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.LASKU_LAATIMINEN) };
  const laheta = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.LASKU_LAHETTAMINEN) };

  // GET /myyntilasku/viite/:pohja — laske viitenumero
  server.get<{ Params: { pohja: string } }>(
    "/myyntilasku/viite/:pohja",
    luku,
    async (request) => {
      return { viite: laskeViitenumero(request.params.pohja) };
    }
  );

  // GET /myyntilasku
  server.get("/myyntilasku", luku, async (request) => {
    const q = request.query as {
      tila?: string;
      alkupvm?: string;
      loppupvm?: string;
      kumppani?: string;
    };

    const ehdot = [eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)];

    if (q.tila === "luonnos") {
      ehdot.push(lte(tosite.tila, TositeTila.VALMISLASKU));
      ehdot.push(gte(tosite.tila, TositeTila.LUONNOS));
    } else if (q.tila === "lahetetty") {
      ehdot.push(gte(tosite.tila, TositeTila.LAHETETTYLASKU));
    } else if (q.tila === "kaikki") {
      ehdot.push(gte(tosite.tila, TositeTila.LUONNOS));
    } else {
      // default: ready + sent invoices
      ehdot.push(gte(tosite.tila, TositeTila.VALMISLASKU));
    }

    if (q.alkupvm) ehdot.push(gte(tosite.laskupvm, q.alkupvm));
    if (q.loppupvm) ehdot.push(lte(tosite.laskupvm, q.loppupvm));
    if (q.kumppani) ehdot.push(eq(tosite.kumppani, parseInt(q.kumppani, 10)));

    return db
      .select({
        id: tosite.id,
        pvm: tosite.pvm,
        laskupvm: tosite.laskupvm,
        erapvm: tosite.erapvm,
        tyyppi: tosite.tyyppi,
        tila: tosite.tila,
        tunniste: tosite.tunniste,
        sarja: tosite.sarja,
        otsikko: tosite.otsikko,
        kumppani: tosite.kumppani,
        viite: tosite.viite,
        kumppaniNimi: kumppani.nimi,
      })
      .from(tosite)
      .leftJoin(kumppani, eq(tosite.kumppani, kumppani.id))
      .where(and(...ehdot))
      .orderBy(tosite.laskupvm);
  });

  // GET /myyntilasku/:id
  server.get<{ Params: { id: string } }>(
    "/myyntilasku/:id",
    luku,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [lasku] = await db
        .select({
          id: tosite.id,
          pvm: tosite.pvm,
          laskupvm: tosite.laskupvm,
          erapvm: tosite.erapvm,
          tyyppi: tosite.tyyppi,
          tila: tosite.tila,
          tunniste: tosite.tunniste,
          sarja: tosite.sarja,
          otsikko: tosite.otsikko,
          viite: tosite.viite,
          kumppani: tosite.kumppani,
          kumppaniNimi: kumppani.nimi,
        })
        .from(tosite)
        .leftJoin(kumppani, eq(tosite.kumppani, kumppani.id))
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)));

      if (!lasku) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      const rivit = await db
        .select()
        .from(rivi)
        .where(eq(rivi.tosite, id))
        .orderBy(rivi.rivi);

      const parsedRivit = rivit.map((r) => ({
        rivi: r.rivi,
        tuote: r.tuote,
        myyntikpl: r.myyntikpl ?? 1,
        ahinta: r.ahinta ?? 0,
        ...(r.json ? JSON.parse(r.json) : {}),
      }));

      const yhteensa = laskeYhteensa(parsedRivit);

      return { ...lasku, rivit: parsedRivit, yhteensa };
    }
  );

  // POST /myyntilasku — create invoice
  server.post("/myyntilasku", kirjoitus, async (request, reply) => {
    const body = request.body as {
      pvm?: string;
      laskupvm?: string;
      erapvm?: string;
      otsikko?: string;
      sarja?: string;
      viite?: string;
      kumppani?: number;
      tila?: number;
      rivit?: LaskuRiviInput[];
    };

    // Seuraava tunniste (laskun numero) sarjassa
    const sarja = body.sarja ?? "MY";
    const [maxRow] = await db
      .select({ maxTunniste: max(tosite.tunniste) })
      .from(tosite)
      .where(and(eq(tosite.tyyppi, MYYNTILASKU_TYYPPI), eq(tosite.sarja, sarja)));
    const seuraavaTunniste = (maxRow?.maxTunniste ?? 0) + 1;

    // Auto-compute viite from tunniste if not provided
    const viite = body.viite ?? laskeViitenumero(seuraavaTunniste);

    const [uusi] = await db
      .insert(tosite)
      .values({
        pvm: body.pvm ?? body.laskupvm ?? new Date().toISOString().slice(0, 10),
        laskupvm: body.laskupvm ?? body.pvm ?? new Date().toISOString().slice(0, 10),
        erapvm: body.erapvm,
        tyyppi: MYYNTILASKU_TYYPPI,
        tila: body.tila ?? TositeTila.VALMISLASKU,
        otsikko: body.otsikko,
        sarja,
        tunniste: seuraavaTunniste,
        viite,
        kumppani: body.kumppani,
      })
      .returning();

    if (!uusi) return reply.status(500).send({ virhe: "Tallennus epäonnistui" });

    if (Array.isArray(body.rivit) && body.rivit.length > 0) {
      await db.insert(rivi).values(
        body.rivit.map((r, i) => ({
          tosite: uusi.id,
          rivi: i + 1,
          tuote: r.tuote,
          myyntikpl: r.myyntikpl,
          ahinta: r.ahinta,
          json: JSON.stringify({ selite: r.selite, alvprosentti: r.alvprosentti }),
        }))
      );
    }

    return reply.status(201).send({ id: uusi.id, tunniste: seuraavaTunniste, viite });
  });

  // PUT /myyntilasku/:id — update invoice + rivit
  server.put<{ Params: { id: string } }>(
    "/myyntilasku/:id",
    kirjoitus,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as {
        pvm?: string;
        laskupvm?: string;
        erapvm?: string;
        otsikko?: string;
        viite?: string;
        kumppani?: number;
        tila?: number;
        rivit?: LaskuRiviInput[];
      };

      await db.delete(rivi).where(eq(rivi.tosite, id));

      const [paivitetty] = await db
        .update(tosite)
        .set({
          pvm: body.pvm ?? body.laskupvm,
          laskupvm: body.laskupvm ?? body.pvm,
          erapvm: body.erapvm,
          otsikko: body.otsikko,
          viite: body.viite,
          kumppani: body.kumppani,
          ...(body.tila !== undefined && { tila: body.tila }),
        })
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)))
        .returning({ id: tosite.id });

      if (!paivitetty) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      if (Array.isArray(body.rivit) && body.rivit.length > 0) {
        await db.insert(rivi).values(
          body.rivit.map((r, i) => ({
            tosite: id,
            rivi: i + 1,
            tuote: r.tuote,
            myyntikpl: r.myyntikpl,
            ahinta: r.ahinta,
            json: JSON.stringify({ selite: r.selite, alvprosentti: r.alvprosentti }),
          }))
        );
      }

      return { id };
    }
  );

  // PATCH /myyntilasku/:id — muuta tila
  server.patch<{ Params: { id: string } }>(
    "/myyntilasku/:id",
    kirjoitus,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as { tila: number };
      const [p] = await db
        .update(tosite)
        .set({ tila: body.tila })
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)))
        .returning({ id: tosite.id });

      if (!p) return reply.status(404).send({ virhe: "Laskua ei löydy" });
      return { id };
    }
  );

  // GET /myyntilasku/:id/finvoice — FinVoice 3.0 XML
  server.get<{ Params: { id: string } }>(
    "/myyntilasku/:id/finvoice",
    luku,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [lasku] = await db
        .select()
        .from(tosite)
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)));
      if (!lasku) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      const rivit = await db.select().from(rivi).where(eq(rivi.tosite, id)).orderBy(rivi.rivi);
      const parsedRivit: LaskuRiviInput[] = rivit.map((r) => ({
        myyntikpl: r.myyntikpl ?? 1,
        ahinta: r.ahinta ?? 0,
        ...((r.json ? JSON.parse(r.json) : {}) as Partial<LaskuRiviInput>),
        alvprosentti: (r.json ? JSON.parse(r.json).alvprosentti : 0) ?? 0,
      }));

      // Hae myyjän tiedot asetuksista
      const asetukset = await db.select().from(asetus);
      const aset = Object.fromEntries(asetukset.map((a) => [a.avain, a.arvo ?? ""]));

      // Hae ostajan tiedot
      let ostajaNimi = "";
      let ostajaAlvtunnus = "";
      if (lasku.kumppani) {
        const [k] = await db.select().from(kumppani).where(eq(kumppani.id, lasku.kumppani));
        ostajaNimi = k?.nimi ?? "";
        ostajaAlvtunnus = k?.alvtunnus ?? "";
      }

      const yhteensa = laskeYhteensa(parsedRivit);

      const xml = buildFinvoiceXml({
        lasku: lasku as unknown as Record<string, unknown>,
        rivit: parsedRivit,
        myyjaNimi: aset["nimi"] ?? "",
        myyjaAlvtunnus: aset["ytunnus"] ?? aset["alvtunnus"] ?? "",
        myyjaIban: aset["iban"] ?? "",
        ostajaNimi,
        ostajaAlvtunnus,
        ...yhteensa,
      });

      void reply.header("Content-Type", "application/xml; charset=UTF-8");
      void reply.header(
        "Content-Disposition",
        `attachment; filename="lasku-${lasku.tunniste ?? id}.xml"`
      );
      return reply.send(xml);
    }
  );

  // GET /myyntilasku/:id/pdf — Finnish invoice PDF with TILISIIRTO + barcode
  server.get<{ Params: { id: string } }>(
    "/myyntilasku/:id/pdf",
    luku,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [lasku] = await db
        .select()
        .from(tosite)
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)));
      if (!lasku) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      const rivit = await db.select().from(rivi).where(eq(rivi.tosite, id)).orderBy(rivi.rivi);
      const parsedRivit: LaskuRiviInput[] = rivit.map((r) => ({
        myyntikpl: r.myyntikpl ?? 1,
        ahinta: r.ahinta ?? 0,
        ...((r.json ? JSON.parse(r.json) : {}) as Partial<LaskuRiviInput>),
        alvprosentti: (r.json ? (JSON.parse(r.json) as { alvprosentti?: number }).alvprosentti : 0) ?? 0,
      }));

      // Seller info from Asetus
      const asetukset = await db.select().from(asetus);
      const aset = Object.fromEntries(asetukset.map((a) => [a.avain, a.arvo ?? ""]));

      // Buyer info from Kumppani
      let ostajaNimi = "";
      let ostajaOsoite: string | undefined;
      let ostajaPostinumero: string | undefined;
      let ostajaKaupunki: string | undefined;
      let ostajaAlvtunnus: string | undefined;
      if (lasku.kumppani) {
        const [k] = await db.select().from(kumppani).where(eq(kumppani.id, lasku.kumppani));
        if (k) {
          ostajaNimi = k.nimi ?? "";
          ostajaAlvtunnus = k.alvtunnus ?? undefined;
          // Parse address from kumppani.json if present
          if (k.json) {
            try {
              const kj = JSON.parse(k.json) as Record<string, string>;
              ostajaOsoite = kj["osoite"] ?? undefined;
              ostajaPostinumero = kj["postinumero"] ?? undefined;
              ostajaKaupunki = kj["kaupunki"] ?? undefined;
            } catch {
              // ignore malformed JSON
            }
          }
        }
      }

      const pdf = await buildLaskuPdf({
        tunniste: lasku.tunniste,
        sarja: lasku.sarja,
        laskupvm: lasku.laskupvm,
        erapvm: lasku.erapvm,
        viite: lasku.viite ? formatoiViite(lasku.viite) : null,
        otsikko: lasku.otsikko,
        rivit: parsedRivit.map((r) => ({
          selite: r.selite ?? null,
          myyntikpl: r.myyntikpl,
          ahinta: r.ahinta,
          alvprosentti: r.alvprosentti,
        })),
        myyjaNimi: aset["nimi"] ?? "",
        myyjaOsoite: aset["osoite"] ?? undefined,
        myyjaPostinumero: aset["postinumero"] ?? undefined,
        myyjaKaupunki: aset["kaupunki"] ?? undefined,
        myyjaYtunnus: aset["ytunnus"] ?? undefined,
        myyjaAlvtunnus: aset["alvtunnus"] ?? undefined,
        myyjaPuhelin: aset["puhelin"] ?? undefined,
        myyjaEmail: aset["email"] ?? undefined,
        myyjaIban: aset["iban"] ?? undefined,
        myyjaBic: aset["bic"] ?? undefined,
        maksuaika: aset["maksuaika"] ?? undefined,
        viivkorko: aset["viivkorko"] ?? undefined,
        ostajaNimi,
        ostajaOsoite,
        ostajaPostinumero,
        ostajaKaupunki,
        ostajaAlvtunnus,
      });

      const filename = `lasku-${lasku.sarja ?? ""}${lasku.tunniste ?? id}.pdf`;
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `attachment; filename="${filename}"`)
        .send(pdf);
    }
  );

  // POST /myyntilasku/:id/laheta — send invoice (email placeholder)
  server.post<{ Params: { id: string } }>(
    "/myyntilasku/:id/laheta",
    laheta,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as { email?: string; tapa?: string };

      const [lasku] = await db
        .select({ id: tosite.id, tila: tosite.tila, tunniste: tosite.tunniste })
        .from(tosite)
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, MYYNTILASKU_TYYPPI)));

      if (!lasku) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      // Placeholder: log and mark as sent
      server.log.info({ laskuId: id, email: body.email, tapa: body.tapa }, "Invoice send requested");

      await db
        .update(tosite)
        .set({ tila: TositeTila.LAHETETTYLASKU })
        .where(eq(tosite.id, id));

      return reply.status(200).send({
        ok: true,
        viesti: `Invoice ${lasku.tunniste ?? id} queued for sending${body.email ? ` to ${body.email}` : ""}`,
      });
    }
  );
};
