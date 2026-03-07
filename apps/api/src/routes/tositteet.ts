/**
 * Tositteet-reitti — kirjanpitotositteet
 *
 * GET    /tositteet           — lista (filter: luonnos|saapuneet|malli|poistetut)
 * GET    /tositteet/:id       — yksittäinen tosite
 * POST   /tositteet           — uusi tosite
 * PUT    /tositteet/:id       — korvaa tosite kokonaan
 * PATCH  /tositteet/:id       — osittainen päivitys
 * DELETE /tositteet/:id       — poista (asettaa tilan POISTETTU)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tosite, vienti, liite, kumppani } from "../db/schema.js";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { TositeTila, Oikeus } from "@kitsas/domain";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { z } from "zod";

const listaQuerySchema = z.object({
  luonnos: z.string().optional(),
  saapuneet: z.string().optional(),
  malli: z.string().optional(),
  poistetut: z.string().optional(),
  kaikki: z.string().optional(),
  alkupvm: z.string().optional(),
  loppupvm: z.string().optional(),
  pvm: z.string().optional(),
  kumppani: z.coerce.number().optional(),
  tyyppi: z.coerce.number().optional(),
  jarjestys: z.string().optional(),
});

export const tositeRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  const luonnos = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_LUONNOS);
  const muokkaus = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS);

  // GET /tositteet
  server.get("/tositteet", { preHandler: luku }, async (request, reply) => {
    const q = listaQuerySchema.safeParse(request.query);
    if (!q.success) {
      return reply.status(400).send({ virhe: q.error.flatten() });
    }
    const params = q.data;

    // Rakenna tila-ehto
    let tilaEhto;
    if ("luonnos" in params && params.luonnos !== undefined) {
      tilaEhto = and(
        gte(tosite.tila, TositeTila.LUONNOS),
        lte(tosite.tila, TositeTila.KIRJANPIDOSSA - 1)
      );
    } else if ("saapuneet" in params && params.saapuneet !== undefined) {
      tilaEhto = and(
        gte(tosite.tila, TositeTila.MALLIPOHJA + 1),
        lte(tosite.tila, TositeTila.LUONNOS - 1)
      );
    } else if ("malli" in params && params.malli !== undefined) {
      tilaEhto = eq(tosite.tila, TositeTila.MALLIPOHJA);
    } else if ("poistetut" in params && params.poistetut !== undefined) {
      tilaEhto = eq(tosite.tila, TositeTila.POISTETTU);
    } else if ("kaikki" in params && params.kaikki !== undefined) {
      tilaEhto = gte(tosite.tila, TositeTila.MALLIPOHJA);
    } else {
      tilaEhto = gte(tosite.tila, TositeTila.KIRJANPIDOSSA);
    }

    const ehdot = [tilaEhto];
    if (params.alkupvm) ehdot.push(gte(tosite.pvm, params.alkupvm));
    if (params.loppupvm) ehdot.push(lte(tosite.pvm, params.loppupvm));
    if (params.pvm) ehdot.push(eq(tosite.pvm, params.pvm));
    if (params.kumppani) ehdot.push(eq(tosite.kumppani, params.kumppani));
    if (params.tyyppi) ehdot.push(eq(tosite.tyyppi, params.tyyppi));

    const tulokset = await db
      .select({
        id: tosite.id,
        pvm: tosite.pvm,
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
      .orderBy(tosite.pvm);

    return tulokset;
  });

  // GET /tositteet/:id
  server.get<{ Params: { id: string } }>(
    "/tositteet/:id",
    { preHandler: luku },
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [tositeTulos] = await db
        .select()
        .from(tosite)
        .where(eq(tosite.id, id));

      if (!tositeTulos) {
        return reply.status(404).send({ virhe: "Tositetta ei löydy" });
      }

      const viennit = await db
        .select()
        .from(vienti)
        .where(eq(vienti.tosite, id))
        .orderBy(vienti.rivi);

      const liitteet = await db
        .select({
          id: liite.id,
          nimi: liite.nimi,
          roolinimi: liite.roolinimi,
          tyyppi: liite.tyyppi,
          sha: liite.sha,
          storageKey: liite.storageKey,
        })
        .from(liite)
        .where(eq(liite.tosite, id));

      return { ...tositeTulos, viennit, liitteet };
    }
  );

  // POST /tositteet
  server.post("/tositteet", { preHandler: luonnos }, async (request, reply) => {
    const body = request.body as Record<string, unknown>;

    const [uusi] = await db
      .insert(tosite)
      .values({
        pvm: body["pvm"] as string,
        tyyppi: body["tyyppi"] as number,
        tila: (body["tila"] as number) ?? TositeTila.LUONNOS,
        otsikko: body["otsikko"] as string | undefined,
        sarja: body["sarja"] as string | undefined,
        viite: body["viite"] as string | undefined,
        kumppani: body["kumppani"] as number | undefined,
        laskupvm: body["laskupvm"] as string | undefined,
        erapvm: body["erapvm"] as string | undefined,
        json: body["json"] ? JSON.stringify(body["json"]) : null,
      })
      .returning();

    if (!uusi) return reply.status(500).send({ virhe: "Tallennus epäonnistui" });

    // Tallenna viennit jos mukana
    if (Array.isArray(body["viennit"]) && body["viennit"].length > 0) {
      const viennitData = (
        body["viennit"] as Array<Record<string, unknown>>
      ).map((v, i) => ({
        rivi: i + 1,
        tosite: uusi.id,
        tili: v["tili"] as number,
        pvm: (v["pvm"] as string) ?? (body["pvm"] as string),
        debetsnt: v["debet"] ? BigInt(v["debet"] as number) : null,
        kreditsnt: v["kredit"] ? BigInt(v["kredit"] as number) : null,
        selite: v["selite"] as string | undefined,
        alvkoodi: v["alvkoodi"] as number | undefined,
        alvprosentti: v["alvprosentti"] as string | undefined,
        kohdennus: (v["kohdennus"] as number) ?? 0,
        tyyppi: (v["tyyppi"] as number) ?? 1,
      }));
      await db.insert(vienti).values(viennitData);
    }

    return reply.status(201).send({ id: uusi.id });
  });

  // PUT /tositteet/:id — korvaa koko tosite
  server.put<{ Params: { id: string } }>(
    "/tositteet/:id",
    { preHandler: muokkaus },
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as Record<string, unknown>;

      // Poista vanhat viennit ja kirjoita uudet
      await db.delete(vienti).where(eq(vienti.tosite, id));

      const [paivitetty] = await db
        .update(tosite)
        .set({
          pvm: body["pvm"] as string,
          tyyppi: body["tyyppi"] as number,
          tila: body["tila"] as number,
          otsikko: body["otsikko"] as string | undefined,
          sarja: body["sarja"] as string | undefined,
          viite: body["viite"] as string | undefined,
          kumppani: body["kumppani"] as number | undefined,
          laskupvm: body["laskupvm"] as string | undefined,
          erapvm: body["erapvm"] as string | undefined,
        })
        .where(eq(tosite.id, id))
        .returning({ id: tosite.id });

      if (!paivitetty)
        return reply.status(404).send({ virhe: "Tositetta ei löydy" });

      if (Array.isArray(body["viennit"]) && body["viennit"].length > 0) {
        const viennitData = (
          body["viennit"] as Array<Record<string, unknown>>
        ).map((v, i) => ({
          rivi: i + 1,
          tosite: id,
          tili: v["tili"] as number,
          pvm: (v["pvm"] as string) ?? (body["pvm"] as string),
          debetsnt: v["debet"] ? BigInt(v["debet"] as number) : null,
          kreditsnt: v["kredit"] ? BigInt(v["kredit"] as number) : null,
          selite: v["selite"] as string | undefined,
          alvkoodi: v["alvkoodi"] as number | undefined,
          alvprosentti: v["alvprosentti"] as string | undefined,
          kohdennus: (v["kohdennus"] as number) ?? 0,
          tyyppi: (v["tyyppi"] as number) ?? 1,
        }));
        await db.insert(vienti).values(viennitData);
      }

      return { id };
    }
  );

  // PATCH /tositteet/:id — osittainen päivitys (esim. tila-muutos)
  server.patch<{ Params: { id: string } }>(
    "/tositteet/:id",
    { preHandler: muokkaus },
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as Partial<{
        tila: number;
        otsikko: string;
        huomio: boolean;
        kommentti: string;
      }>;

      const [paivitetty] = await db
        .update(tosite)
        .set({
          ...(body.tila !== undefined && { tila: body.tila }),
          ...(body.otsikko !== undefined && { otsikko: body.otsikko }),
        })
        .where(eq(tosite.id, id))
        .returning({ id: tosite.id });

      if (!paivitetty)
        return reply.status(404).send({ virhe: "Tositetta ei löydy" });

      return { id };
    }
  );

  // DELETE /tositteet/:id — asettaa tilan POISTETTU (ei fyysistä poistoa)
  server.delete<{ Params: { id: string } }>(
    "/tositteet/:id",
    { preHandler: muokkaus },
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      await db
        .update(tosite)
        .set({ tila: TositeTila.POISTETTU })
        .where(eq(tosite.id, id));

      return reply.status(204).send();
    }
  );
};
