/**
 * Tilinpäätös-reitti — tilikauden päättäminen
 *
 * GET  /tilinpaatos                         — lista tilikausista (päätöstilanne)
 * GET  /tilinpaatos/:tilikausi/laskelma     — T/L-laskelma tilikauden sulkemista varten
 * POST /tilinpaatos/:tilikausi/suljeTilit   — luo päättämistosite (tyyppi=9)
 * POST /tilinpaatos/:tilikausi/lukitse      — lukitse tilikausi (estä muokkaus)
 * POST /tilinpaatos/:tilikausi/avaa         — avaa lukittu tilikausi (admin)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tilikausi, tili, tosite, vienti } from "../db/schema.js";
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { TositeTila, Oikeus } from "@kitsas/domain";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";

/** Hae tilikauden tiedot tai palauta null */
async function haeTilikausi(alkaa: string) {
  const [kausi] = await db.select().from(tilikausi).where(eq(tilikausi.alkaa, alkaa));
  return kausi ?? null;
}

/** Parsi JSON-kenttä turvallisesti */
function parseJson(json: string | null | undefined): Record<string, unknown> {
  try {
    return json ? (JSON.parse(json) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Hae tilin nimi JSON-kentästä */
function tiliNimi(json: string | null | undefined): string {
  const parsed = parseJson(json);
  const nimiField = parsed["nimi"];
  if (typeof nimiField === "string") return nimiField;
  if (nimiField && typeof nimiField === "object") {
    const n = nimiField as Record<string, string>;
    return n["fi"] ?? n["en"] ?? n["sv"] ?? "";
  }
  return "";
}

/** Laske T/L-saldot tilikauden ajalta */
async function laskeSaldot(alkupvm: string, loppupvm: string) {
  // Hae T/L-tilit (tyyppi CL=myynti, C=muut tuotot, D=kulut)
  const plTilit = await db
    .select()
    .from(tili)
    .where(inArray(tili.tyyppi, ["CL", "C", "D"]));

  const tiliMap = new Map(plTilit.map((t) => [t.numero, t]));

  // Hae vientisaldot aikavälillä (vain kirjanpidossa-tila, ei tilinpäätöstositteita)
  const saldot = await db
    .select({
      tili: vienti.tili,
      debetYht: sql<string>`SUM(COALESCE(${vienti.debetsnt}, 0))`,
      kreditYht: sql<string>`SUM(COALESCE(${vienti.kreditsnt}, 0))`,
    })
    .from(vienti)
    .innerJoin(tosite, eq(vienti.tosite, tosite.id))
    .where(
      and(
        gte(vienti.pvm, alkupvm),
        lte(vienti.pvm, loppupvm),
        gte(tosite.tila, TositeTila.KIRJANPIDOSSA)
      )
    )
    .groupBy(vienti.tili)
    .orderBy(vienti.tili);

  const tuotot: Array<{ tili: number; nimi: string; saldo: number }> = [];
  const kulut: Array<{ tili: number; nimi: string; saldo: number }> = [];

  for (const s of saldot) {
    if (!s.tili) continue;
    const tiliInfo = tiliMap.get(s.tili);
    if (!tiliInfo) continue;

    const debet = Number(s.debetYht);
    const kredit = Number(s.kreditYht);
    const nimi = tiliNimi(tiliInfo.json);

    if (tiliInfo.tyyppi === "CL" || tiliInfo.tyyppi === "C") {
      const saldo = kredit - debet;
      if (saldo !== 0) tuotot.push({ tili: s.tili, nimi, saldo });
    } else if (tiliInfo.tyyppi === "D") {
      const saldo = debet - kredit;
      if (saldo !== 0) kulut.push({ tili: s.tili, nimi, saldo });
    }
  }

  const tuototYht = tuotot.reduce((acc, r) => acc + r.saldo, 0);
  const kulutYht = kulut.reduce((acc, r) => acc + r.saldo, 0);
  const tulos = tuototYht - kulutYht;

  return { tuotot, kulut, tuototYht, kulutYht, tulos };
}

/** Tarkista onko tilinpäätöstosite jo olemassa */
async function onkoSulkevaTositetta(loppupvm: string): Promise<boolean> {
  const olemassa = await db
    .select({ id: tosite.id })
    .from(tosite)
    .where(
      and(
        eq(tosite.tyyppi, 9),
        eq(tosite.pvm, loppupvm),
        gte(tosite.tila, TositeTila.KIRJANPIDOSSA)
      )
    );
  return olemassa.length > 0;
}

export const tilinpaatosRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TILINPAATOS) };

  // GET /tilinpaatos — tilikaudet päätöstilanteen kanssa
  server.get("/tilinpaatos", auth, async () => {
    const kaudet = await db
      .select()
      .from(tilikausi)
      .orderBy(tilikausi.alkaa);

    return kaudet.map((k) => {
      const paatos = parseJson(k.json);
      return {
        alkaa: k.alkaa,
        loppuu: k.loppuu,
        lukittu: paatos["lukittu"] === true,
        paatospvm: paatos["paatospvm"] ?? null,
      };
    });
  });

  // GET /tilinpaatos/:tilikausi/laskelma — T/L-laskelma sulkemista varten
  server.get<{ Params: { tilikausi: string } }>(
    "/tilinpaatos/:tilikausi/laskelma",
    auth,
    async (request, reply) => {
      const alkaa = request.params.tilikausi;

      const kausi = await haeTilikausi(alkaa);
      if (!kausi) return reply.status(404).send({ virhe: "Tilikautta ei löydy" });

      const paatos = parseJson(kausi.json);
      const lukittu = paatos["lukittu"] === true;
      const onSuljettu = await onkoSulkevaTositetta(kausi.loppuu);

      const { tuotot, kulut, tuototYht, kulutYht, tulos } = await laskeSaldot(
        alkaa,
        kausi.loppuu
      );

      return {
        alkupvm: alkaa,
        loppupvm: kausi.loppuu,
        tuotot,
        kulut,
        tuototYht,
        kulutYht,
        tulos,
        voiSulkea: !lukittu && !onSuljettu,
      };
    }
  );

  // POST /tilinpaatos/:tilikausi/suljeTilit — luo tilinpäätöstosite
  server.post<{ Params: { tilikausi: string } }>(
    "/tilinpaatos/:tilikausi/suljeTilit",
    auth,
    async (request, reply) => {
      const alkaa = request.params.tilikausi;

      const kausi = await haeTilikausi(alkaa);
      if (!kausi) return reply.status(404).send({ virhe: "Tilikautta ei löydy" });

      const paatos = parseJson(kausi.json);
      if (paatos["lukittu"] === true) {
        return reply.status(400).send({ virhe: "Tilikausi on lukittu" });
      }

      if (await onkoSulkevaTositetta(kausi.loppuu)) {
        return reply.status(400).send({ virhe: "Tilinpäätöstosite on jo olemassa" });
      }

      const { tuotot, kulut, tulos } = await laskeSaldot(alkaa, kausi.loppuu);

      // Rakenna viennit: tuottojen nollaus (debet) + kulujen nollaus (kredit) + 2251
      const rivit: Array<{ tili: number; debetsnt: bigint | null; kreditsnt: bigint | null }> =
        [];

      for (const r of tuotot) {
        if (r.saldo > 0) {
          rivit.push({ tili: r.tili, debetsnt: BigInt(r.saldo), kreditsnt: null });
        }
      }
      for (const r of kulut) {
        if (r.saldo > 0) {
          rivit.push({ tili: r.tili, debetsnt: null, kreditsnt: BigInt(r.saldo) });
        }
      }

      // Tulos 2251-tilille
      if (tulos > 0) {
        rivit.push({ tili: 2251, debetsnt: null, kreditsnt: BigInt(tulos) });
      } else if (tulos < 0) {
        rivit.push({ tili: 2251, debetsnt: BigInt(-tulos), kreditsnt: null });
      }

      const vuosi = kausi.loppuu.slice(0, 4);

      const [uusiTosite] = await db
        .insert(tosite)
        .values({
          pvm: kausi.loppuu,
          tyyppi: 9,
          tila: TositeTila.KIRJANPIDOSSA,
          otsikko: `Tilinpäätös ${vuosi}`,
        })
        .returning();

      if (!uusiTosite) {
        return reply.status(500).send({ virhe: "Tositteen luonti epäonnistui" });
      }

      if (rivit.length > 0) {
        await db.insert(vienti).values(
          rivit.map((r, i) => ({
            rivi: i + 1,
            tosite: uusiTosite.id,
            tili: r.tili,
            pvm: kausi.loppuu,
            debetsnt: r.debetsnt,
            kreditsnt: r.kreditsnt,
            selite: `Tilinpäätös ${vuosi}`,
            kohdennus: 0,
            tyyppi: 1,
          }))
        );
      }

      return { tositeId: uusiTosite.id };
    }
  );

  // POST /tilinpaatos/:tilikausi/lukitse — lukitse tilikausi
  server.post<{ Params: { tilikausi: string } }>(
    "/tilinpaatos/:tilikausi/lukitse",
    auth,
    async (request, reply) => {
      const alkaa = request.params.tilikausi;

      const kausi = await haeTilikausi(alkaa);
      if (!kausi) return reply.status(404).send({ virhe: "Tilikautta ei löydy" });

      const nykyinenJson = parseJson(kausi.json);

      if (nykyinenJson["lukittu"] === true) {
        return reply.status(400).send({ virhe: "Tilikausi on jo lukittu" });
      }

      const uusiJson = {
        ...nykyinenJson,
        lukittu: true,
        paatospvm: new Date().toISOString().slice(0, 10),
      };

      await db
        .update(tilikausi)
        .set({ json: JSON.stringify(uusiJson) })
        .where(eq(tilikausi.alkaa, alkaa));

      return {
        alkaa,
        lukittu: true,
        paatospvm: uusiJson["paatospvm"],
        viesti: "Tilikausi lukittu onnistuneesti",
      };
    }
  );

  // POST /tilinpaatos/:tilikausi/avaa — avaa lukittu tilikausi
  server.post<{ Params: { tilikausi: string } }>(
    "/tilinpaatos/:tilikausi/avaa",
    auth,
    async (request, reply) => {
      const alkaa = request.params.tilikausi;

      const kausi = await haeTilikausi(alkaa);
      if (!kausi) return reply.status(404).send({ virhe: "Tilikautta ei löydy" });

      const nykyinenJson = parseJson(kausi.json);
      const uusiJson = { ...nykyinenJson, lukittu: false, paatospvm: null };

      await db
        .update(tilikausi)
        .set({ json: JSON.stringify(uusiJson) })
        .where(eq(tilikausi.alkaa, alkaa));

      return { alkaa, lukittu: false, viesti: "Tilikausi avattu" };
    }
  );
};
