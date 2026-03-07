/**
 * ALV-reitti — arvonlisäveroilmoitukset
 *
 * GET  /alv                   — lista ALV-ilmoituksista
 * GET  /alv/laskelma          — laske ALV-ilmoituksen tiedot (ei tallenneta)
 * POST /alv                   — tallenna ALV-ilmoitus
 * POST /alv/:id/ilmoita       — lähetä Verohallintoon (OmaVero-placeholder)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { alvIlmoitus, vienti, tosite } from "../db/schema.js";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, AlvKoodi, Oikeus } from "@kitsas/domain";

/**
 * Suomalaisen ALV-ilmoituksen kentät (OmaVero-kenttänumerot).
 * Perustuu Verohallinnon ohjeeseen.
 */
const ALV_KENTAT: Record<
  number,
  { kentta: string; kuvaus: string; ostoVaiko: "myynti" | "osto" | "vero" }
> = {
  [AlvKoodi.MYYNNIT_NETTO]:        { kentta: "301", kuvaus: "Domestic sales",            ostoVaiko: "myynti" },
  [AlvKoodi.YHTEISOM_MYYNNIT]:     { kentta: "308", kuvaus: "EU goods sales",             ostoVaiko: "myynti" },
  [AlvKoodi.YHTEISOM_OSTOT]:       { kentta: "305", kuvaus: "EU goods acquisitions",      ostoVaiko: "osto"   },
  [AlvKoodi.RAKENNUSPALVELU_MYYNTI]:{ kentta: "310", kuvaus: "Construction sales (0%)",  ostoVaiko: "myynti" },
  [AlvKoodi.RAKENNUSPALVELU_OSTO]: { kentta: "307", kuvaus: "Reverse charge purchases",  ostoVaiko: "osto"   },
  [AlvKoodi.TAVAROIDEN_TUONTI]:    { kentta: "306", kuvaus: "Imports of goods",           ostoVaiko: "osto"   },
  [AlvKoodi.MARGINAALI_MYYNTI]:    { kentta: "310", kuvaus: "Margin scheme sales",        ostoVaiko: "myynti" },
  [AlvKoodi.MYYNNIT_BRUTTO]:       { kentta: "301", kuvaus: "Domestic sales (gross)",     ostoVaiko: "myynti" },
  [AlvKoodi.OSTOT_NETTO]:          { kentta: "320", kuvaus: "Deductible purchases",       ostoVaiko: "osto"   },
  [AlvKoodi.OSTOT_BRUTTO]:         { kentta: "320", kuvaus: "Deductible purchases (gross)",ostoVaiko: "osto"  },
};

/** Laske ALV-summa koodien ja prosenttien mukaan */
interface AlvErittely {
  alvkoodi: number;
  alvprosentti: string | null;
  kuvaus: string;
  kentta: string;
  peruste: number;  // veron peruste sentissä
  vero: number;     // ALV-määrä sentissä
}

function arvioimyyntiVero(peruste: number, prosentti: number): number {
  return Math.round(peruste * prosentti / 100);
}

export const alvRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.ALV_ILMOITUS) };

  // GET /alv — lista kaikista ilmoituksista
  server.get("/alv", auth, async () => {
    return db.select().from(alvIlmoitus).orderBy(alvIlmoitus.alkupvm);
  });

  // GET /alv/laskelma?alkupvm=&loppupvm= — laske ALV-ilmoitustiedot
  server.get("/alv/laskelma", auth, async (request, reply) => {
    const q = request.query as { alkupvm?: string; loppupvm?: string };
    if (!q.alkupvm || !q.loppupvm) {
      return reply.status(400).send({ virhe: "alkupvm ja loppupvm vaaditaan" });
    }

    // Hae koodikohtaiset summat
    const rivit = await db
      .select({
        alvkoodi: vienti.alvkoodi,
        alvprosentti: vienti.alvprosentti,
        debetYht: sql<string>`SUM(COALESCE(${vienti.debetsnt}, 0))`,
        kreditYht: sql<string>`SUM(COALESCE(${vienti.kreditsnt}, 0))`,
      })
      .from(vienti)
      .innerJoin(tosite, eq(vienti.tosite, tosite.id))
      .where(
        and(
          gte(vienti.pvm, q.alkupvm),
          lte(vienti.pvm, q.loppupvm),
          gte(tosite.tila, TositeTila.KIRJANPIDOSSA),
          sql`${vienti.alvkoodi} IS NOT NULL AND ${vienti.alvkoodi} > 0`
        )
      )
      .groupBy(vienti.alvkoodi, vienti.alvprosentti)
      .orderBy(vienti.alvkoodi);

    // Muodosta erittely
    const erittely: AlvErittely[] = [];
    let myyntiVerotYht = 0;
    let ostoVehennettyYht = 0;

    for (const rivi of rivit) {
      if (!rivi.alvkoodi) continue;
      const kenttaTiedot = ALV_KENTAT[rivi.alvkoodi];
      if (!kenttaTiedot) continue;

      const debet = Number(rivi.debetYht);
      const kredit = Number(rivi.kreditYht);
      const prosentti = parseFloat(rivi.alvprosentti ?? "0");

      // Myynneissä (netto): peruste = kredit-debet, vero lasketaan siitä
      // Ostoissa: peruste = debet-kredit (kustannus)
      let peruste: number;
      let vero: number;

      if (kenttaTiedot.ostoVaiko === "myynti") {
        peruste = Math.abs(kredit - debet);
        vero = arvioimyyntiVero(peruste, prosentti);
        myyntiVerotYht += vero;
      } else if (kenttaTiedot.ostoVaiko === "osto") {
        peruste = Math.abs(debet - kredit);
        vero = arvioimyyntiVero(peruste, prosentti);
        ostoVehennettyYht += vero;
      } else {
        peruste = 0;
        vero = 0;
      }

      erittely.push({
        alvkoodi: rivi.alvkoodi,
        alvprosentti: rivi.alvprosentti,
        kuvaus: kenttaTiedot.kuvaus,
        kentta: kenttaTiedot.kentta,
        peruste,
        vero,
      });
    }

    const maksettavaAlv = myyntiVerotYht - ostoVehennettyYht;

    return {
      alkupvm: q.alkupvm,
      loppupvm: q.loppupvm,
      erittely,
      yhteenveto: {
        myyntiVerotYht,
        ostoVehennettyYht,
        maksettavaAlv,
        palautettavaAlv: maksettavaAlv < 0 ? Math.abs(maksettavaAlv) : 0,
      },
    };
  });

  // POST /alv — tallenna ilmoitus
  server.post("/alv", auth, async (request, reply) => {
    const body = request.body as {
      alkupvm: string;
      loppupvm: string;
      json?: Record<string, unknown>;
    };

    const [uusi] = await db
      .insert(alvIlmoitus)
      .values({
        alkupvm: body.alkupvm,
        loppupvm: body.loppupvm,
        json: body.json ? JSON.stringify(body.json) : null,
      })
      .returning();

    return reply.status(201).send(uusi);
  });

  // POST /alv/:id/ilmoita — lähetä Verohallintoon (placeholder)
  server.post<{ Params: { id: string } }>(
    "/alv/:id/ilmoita",
    auth,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [ilmoitus] = await db
        .select()
        .from(alvIlmoitus)
        .where(eq(alvIlmoitus.id, id));

      if (!ilmoitus) {
        return reply.status(404).send({ virhe: "Ilmoitusta ei löydy" });
      }

      // Placeholder: OmaVero API integration (Phase 4 - requires Verohallinto API credentials)
      server.log.info(
        { alvIlmoitusId: id, alkupvm: ilmoitus.alkupvm, loppupvm: ilmoitus.loppupvm },
        "VAT declaration submit requested (OmaVero placeholder)"
      );

      // Merkitään lähetetyksi JSON-kenttään
      const paivitettyJson = {
        ...(ilmoitus.json ? JSON.parse(ilmoitus.json) : {}),
        lahetetty: new Date().toISOString(),
        tila: "lahetetty_placeholder",
      };

      await db
        .update(alvIlmoitus)
        .set({ json: JSON.stringify(paivitettyJson) })
        .where(eq(alvIlmoitus.id, id));

      return {
        ok: true,
        viesti:
          "VAT declaration submitted (OmaVero integration placeholder — real submission requires Verohallinto API credentials)",
        alkupvm: ilmoitus.alkupvm,
        loppupvm: ilmoitus.loppupvm,
      };
    }
  );
};
