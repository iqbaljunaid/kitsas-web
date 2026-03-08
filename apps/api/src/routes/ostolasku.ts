/**
 * Ostolasku-reitti — saapuvien ostolaskujen hallinta (tyyppi=7)
 *
 * GET    /ostolaskut              — lista (saapuneet|luonnos|kaikki)
 * GET    /ostolaskut/:id          — yksittäinen ostolasku + liitteet
 * POST   /ostolaskut              — luo uusi + liitä tiedosto (multipart)
 * PUT    /ostolaskut/:id          — päivitä metatiedot
 * PATCH  /ostolaskut/:id          — muuta tila
 * DELETE /ostolaskut/:id          — poista (pehmeä: tila=POISTETTU)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tosite, liite, kumppani } from "../db/schema.js";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, Oikeus } from "@kitsas/domain";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";

const OSTOLASKU_TYYPPI = 7;

const s3 = new S3Client({
  region: process.env["S3_REGION"] ?? "auto",
  endpoint: process.env["S3_ENDPOINT"] ?? "http://localhost:9000",
  credentials: {
    accessKeyId: process.env["S3_ACCESS_KEY"] ?? "minioadmin",
    secretAccessKey: process.env["S3_SECRET_KEY"] ?? "minioadmin",
  },
  forcePathStyle: true,
});

const BUCKET = process.env["S3_BUCKET"] ?? "kitsas-liitteet";

export const ostolaskutRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS) };

  // GET /ostolaskut — lista ostolaskuista
  server.get("/ostolaskut", luku, async (request) => {
    const q = request.query as {
      saapuneet?: string;
      luonnos?: string;
      kaikki?: string;
      alkupvm?: string;
      loppupvm?: string;
      kumppani?: string;
    };

    const ehdot = [
      eq(tosite.tyyppi, OSTOLASKU_TYYPPI),
      ne(tosite.tila, TositeTila.POISTETTU),
    ];

    if (q.luonnos === "1") {
      ehdot.push(eq(tosite.tila, TositeTila.LUONNOS));
    } else if (q.kaikki === "1") {
      // kaikki paitsi poistetut — jo suodatettu yllä
    } else {
      // Oletuksena: saapuneet (SAAPUNUT=20, TARKASTETTU=30, HYVAKSYTTY=40)
      ehdot.push(gte(tosite.tila, TositeTila.SAAPUNUT));
      ehdot.push(lte(tosite.tila, TositeTila.HYVAKSYTTY));
    }

    if (q.alkupvm) ehdot.push(gte(tosite.pvm, q.alkupvm));
    if (q.loppupvm) ehdot.push(lte(tosite.pvm, q.loppupvm));
    if (q.kumppani) ehdot.push(eq(tosite.kumppani, parseInt(q.kumppani, 10)));

    return db
      .select({
        id: tosite.id,
        pvm: tosite.pvm,
        laskupvm: tosite.laskupvm,
        erapvm: tosite.erapvm,
        tila: tosite.tila,
        otsikko: tosite.otsikko,
        kumppani: tosite.kumppani,
        kumppaniNimi: kumppani.nimi,
        viite: tosite.viite,
      })
      .from(tosite)
      .leftJoin(kumppani, eq(tosite.kumppani, kumppani.id))
      .where(and(...ehdot))
      .orderBy(tosite.pvm);
  });

  // GET /ostolaskut/:id
  server.get<{ Params: { id: string } }>(
    "/ostolaskut/:id",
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
          tila: tosite.tila,
          otsikko: tosite.otsikko,
          kumppani: tosite.kumppani,
          kumppaniNimi: kumppani.nimi,
          viite: tosite.viite,
        })
        .from(tosite)
        .leftJoin(kumppani, eq(tosite.kumppani, kumppani.id))
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, OSTOLASKU_TYYPPI)));

      if (!lasku) return reply.status(404).send({ virhe: "Laskua ei löydy" });

      const liitteet = await db
        .select({ id: liite.id, nimi: liite.nimi, tyyppi: liite.tyyppi, sha: liite.sha })
        .from(liite)
        .where(eq(liite.tosite, id));

      return { ...lasku, liitteet };
    }
  );

  // POST /ostolaskut — luo ostolasku + liitä tiedosto (multipart)
  server.post("/ostolaskut", kirjoitus, async (request, reply) => {
    reply.raw.setTimeout(60_000);

    let dataPart: string | undefined;
    let filePart: { buffer: Buffer; filename: string; mimetype: string } | undefined;

    // Käy läpi kaikki multipart-osat
    for await (const part of request.parts()) {
      if (part.type === "field" && part.fieldname === "data") {
        dataPart = part.value as string;
      } else if (part.type === "file" && part.fieldname === "tiedosto") {
        const chunks: Buffer[] = [];
        for await (const chunk of part.file) {
          chunks.push(chunk as Buffer);
        }
        filePart = {
          buffer: Buffer.concat(chunks),
          filename: part.filename,
          mimetype: part.mimetype,
        };
      } else if (part.type === "file") {
        // Tyhjennä tuntemattomat tiedosto-osat
        part.file.resume();
      }
    }

    if (!dataPart) {
      return reply.status(400).send({ virhe: "data-kenttä puuttuu" });
    }

    let meta: {
      laskupvm?: string;
      erapvm?: string;
      otsikko?: string;
      kumppani?: number;
      viite?: string;
      tila?: number;
    };

    try {
      meta = JSON.parse(dataPart) as typeof meta;
    } catch {
      return reply.status(400).send({ virhe: "data-kenttä ei ole kelvollista JSON:ia" });
    }

    const tana = new Date().toISOString().slice(0, 10);

    // Luo Tosite-rivi
    const [uusi] = await db
      .insert(tosite)
      .values({
        pvm: meta.laskupvm ?? tana,
        laskupvm: meta.laskupvm ?? tana,
        erapvm: meta.erapvm,
        tyyppi: OSTOLASKU_TYYPPI,
        tila: meta.tila ?? TositeTila.SAAPUNUT,
        otsikko: meta.otsikko,
        kumppani: meta.kumppani,
        viite: meta.viite,
      })
      .returning();

    if (!uusi) return reply.status(500).send({ virhe: "Tallennus epäonnistui" });

    // Jos tiedosto mukana, lataa S3:een ja lisää Liite-rivi
    let liiteId: number | undefined;
    if (filePart) {
      const sha = createHash("sha256").update(filePart.buffer).digest("hex");
      const storageKey = `${uusi.id}/${sha}-${filePart.filename}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: storageKey,
          Body: filePart.buffer,
          ContentType: filePart.mimetype,
        })
      );

      const [uusiLiite] = await db
        .insert(liite)
        .values({
          tosite: uusi.id,
          nimi: filePart.filename,
          tyyppi: filePart.mimetype,
          sha,
          storageKey,
        })
        .returning({ id: liite.id });

      liiteId = uusiLiite?.id;
    }

    return reply.status(201).send({ id: uusi.id, liiteId });
  });

  // PUT /ostolaskut/:id — päivitä metatiedot
  server.put<{ Params: { id: string } }>(
    "/ostolaskut/:id",
    kirjoitus,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as {
        laskupvm?: string;
        erapvm?: string;
        otsikko?: string;
        kumppani?: number;
        viite?: string;
        tila?: number;
      };

      const [paivitetty] = await db
        .update(tosite)
        .set({
          pvm: body.laskupvm,
          laskupvm: body.laskupvm,
          erapvm: body.erapvm,
          otsikko: body.otsikko,
          kumppani: body.kumppani,
          viite: body.viite,
          ...(body.tila !== undefined && { tila: body.tila }),
        })
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, OSTOLASKU_TYYPPI)))
        .returning({ id: tosite.id });

      if (!paivitetty) return reply.status(404).send({ virhe: "Laskua ei löydy" });
      return { id };
    }
  );

  // PATCH /ostolaskut/:id — muuta vain tila
  server.patch<{ Params: { id: string } }>(
    "/ostolaskut/:id",
    kirjoitus,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const body = request.body as { tila: number };
      const [p] = await db
        .update(tosite)
        .set({ tila: body.tila })
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, OSTOLASKU_TYYPPI)))
        .returning({ id: tosite.id });

      if (!p) return reply.status(404).send({ virhe: "Laskua ei löydy" });
      return { id };
    }
  );

  // DELETE /ostolaskut/:id — pehmeä poisto
  server.delete<{ Params: { id: string } }>(
    "/ostolaskut/:id",
    kirjoitus,
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      // Poista liitteet S3:sta
      const liitteet = await db
        .select({ id: liite.id, storageKey: liite.storageKey })
        .from(liite)
        .where(eq(liite.tosite, id));

      for (const l of liitteet) {
        if (l.storageKey) {
          await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: l.storageKey }));
        }
      }

      // Pehmeä poisto: tila → POISTETTU
      const [p] = await db
        .update(tosite)
        .set({ tila: TositeTila.POISTETTU })
        .where(and(eq(tosite.id, id), eq(tosite.tyyppi, OSTOLASKU_TYYPPI)))
        .returning({ id: tosite.id });

      if (!p) return reply.status(404).send({ virhe: "Laskua ei löydy" });
      return reply.status(204).send();
    }
  );
};
