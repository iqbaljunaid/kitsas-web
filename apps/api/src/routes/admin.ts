/**
 * Admin-reitit — käyttäjähallinta ja kirjanpitohallinta (vaatii isAdmin)
 *
 * Käyttäjät:
 * GET    /admin/users                     — lista käyttäjistä
 * POST   /admin/users                     — luo käyttäjä
 * PUT    /admin/users/:id                 — muokkaa käyttäjää
 * DELETE /admin/users/:id                 — poista käyttäjä (409 jos rooleja)
 *
 * Kirjanpidot:
 * POST   /admin/books                     — luo uusi kirjanpito
 * PUT    /admin/books/:id                 — muokkaa kirjanpidon nimeä
 * DELETE /admin/books/:id                 — poista kirjanpito (DROP SCHEMA)
 *
 * Käyttöoikeudet:
 * GET    /admin/books/:id/users           — lista kirjanpidon käyttäjistä
 * POST   /admin/books/:id/users           — lisää/päivitä käyttäjäoikeudet
 * DELETE /admin/books/:id/users/:userId   — poista käyttäjäoikeudet
 */
import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import * as argon2 from "argon2";
import Database from "better-sqlite3";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { vaatiAdmin } from "../auth/middleware.js";
import { luoKirjanpito, poistaKirjanpito, luoSkeemaDDL, type KirjanpitoTyyppi } from "../services/kirjanpitoAlustus.js";
import { suoritaMigraatio, MigraatioVirhe } from "../services/kitsasMigraatio.js";

export const adminRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiAdmin };

  // GET /admin/users
  server.get("/users", auth, async () => {
    const kayttajat = (await db.execute(
      sql`SELECT id, email, nimi, on_admin FROM public.kayttaja ORDER BY email`
    )) as Array<{ id: number; email: string; nimi: string | null; on_admin: boolean }>;
    return kayttajat;
  });

  // POST /admin/users
  server.post("/users", auth, async (request, reply) => {
    const body = request.body as {
      email: string;
      nimi?: string;
      salasana: string;
      on_admin?: boolean;
    };

    if (!body.email || !body.salasana) {
      return reply.status(400).send({ virhe: "email ja salasana vaaditaan" });
    }

    const hash = await argon2.hash(body.salasana);
    const tulos = (await db.execute(
      sql`INSERT INTO public.kayttaja (email, salasana_hash, nimi, on_admin)
          VALUES (${body.email}, ${hash}, ${body.nimi ?? null}, ${body.on_admin ?? false})
          RETURNING id`
    )) as Array<{ id: number }>;

    return reply.status(201).send({ id: tulos[0]!.id });
  });

  // PUT /admin/users/:id
  server.put<{ Params: { id: string } }>("/users/:id", auth, async (request, reply) => {
    const id = Number(request.params.id);
    const body = request.body as {
      email?: string;
      nimi?: string;
      salasana?: string;
      on_admin?: boolean;
    };

    // Hae nykyiset arvot muuttumattomia kenttiä varten
    const nykyinen = (await db.execute(
      sql`SELECT email, nimi, on_admin FROM public.kayttaja WHERE id = ${id} LIMIT 1`
    )) as Array<{ email: string; nimi: string | null; on_admin: boolean }>;

    if (!nykyinen.length) {
      return reply.status(404).send({ virhe: "Käyttäjää ei löydy" });
    }

    const cur = nykyinen[0]!;
    const newEmail = body.email !== undefined ? body.email : cur.email;
    const newNimi = body.nimi !== undefined ? body.nimi : cur.nimi;
    const newOnAdmin = body.on_admin !== undefined ? body.on_admin : cur.on_admin;

    if (body.salasana) {
      const hash = await argon2.hash(body.salasana);
      await db.execute(
        sql`UPDATE public.kayttaja
            SET email = ${newEmail}, nimi = ${newNimi}, salasana_hash = ${hash}, on_admin = ${newOnAdmin}
            WHERE id = ${id}`
      );
    } else {
      await db.execute(
        sql`UPDATE public.kayttaja
            SET email = ${newEmail}, nimi = ${newNimi}, on_admin = ${newOnAdmin}
            WHERE id = ${id}`
      );
    }

    return reply.status(204).send();
  });

  // DELETE /admin/users/:id
  server.delete<{ Params: { id: string } }>("/users/:id", auth, async (request, reply) => {
    const id = Number(request.params.id);

    if (id === request.user.sub) {
      return reply.status(403).send({ virhe: "Et voi poistaa omaa käyttäjätiliäsi" });
    }

    const roolit = (await db.execute(
      sql`SELECT count(*) AS lkm FROM public.kirjanpito_rooli WHERE kayttaja = ${id}`
    )) as Array<{ lkm: string }>;

    if (Number(roolit[0]!.lkm) > 0) {
      return reply.status(409).send({
        virhe: "Käyttäjällä on kirjanpito-oikeuksia — poista ensin roolit",
      });
    }

    await db.execute(sql`DELETE FROM public.kayttaja WHERE id = ${id}`);
    return reply.status(204).send();
  });

  // ── Kirjanpito-CRUD ────────────────────────────────────────────────────────

  // POST /admin/books — luo uusi kirjanpito
  server.post("/books", auth, async (request, reply) => {
    const body = request.body as {
      nimi: string;
      tyyppi: "yritys" | "yhdistys" | "asoy" | "yksityistalous";
      alkaa: string;
      loppuu: string;
    };

    if (!body.nimi || !body.tyyppi || !body.alkaa || !body.loppuu) {
      return reply.status(400).send({ virhe: "nimi, tyyppi, alkaa ja loppuu vaaditaan" });
    }

    const TUETUT_TYYPIT = ["yritys", "yhdistys", "asoy", "yksityistalous"] as const;
    if (!TUETUT_TYYPIT.includes(body.tyyppi)) {
      return reply.status(400).send({ virhe: "Tuntematon kirjanpitotyyppi" });
    }

    try {
      const bookId = await luoKirjanpito(
        body.nimi,
        body.tyyppi,
        body.alkaa,
        body.loppuu,
        request.user.sub
      );
      return reply.status(201).send({ id: bookId });
    } catch (err) {
      request.log.error(err, "Kirjanpidon luonti epäonnistui");
      return reply.status(500).send({ virhe: "Kirjanpidon luonti epäonnistui" });
    }
  });

  // PUT /admin/books/:id — muokkaa kirjanpidon nimeä
  server.put<{ Params: { id: string } }>("/books/:id", auth, async (request, reply) => {
    const body = request.body as { nimi: string };
    if (!body.nimi) {
      return reply.status(400).send({ virhe: "nimi vaaditaan" });
    }
    const tulos = (await db.execute(
      sql`UPDATE public.kirjanpito SET nimi = ${body.nimi} WHERE id = ${request.params.id} RETURNING id`
    )) as Array<{ id: string }>;
    if (!tulos.length) {
      return reply.status(404).send({ virhe: "Kirjanpitoa ei löydy" });
    }
    return reply.status(204).send();
  });

  // DELETE /admin/books/:id — poista kirjanpito + DROP SCHEMA
  server.delete<{ Params: { id: string } }>("/books/:id", auth, async (request, reply) => {
    const bookId = request.params.id;
    const olemassa = (await db.execute(
      sql`SELECT id FROM public.kirjanpito WHERE id = ${bookId} LIMIT 1`
    )) as Array<{ id: string }>;
    if (!olemassa.length) {
      return reply.status(404).send({ virhe: "Kirjanpitoa ei löydy" });
    }
    try {
      await poistaKirjanpito(bookId);
    } catch (err) {
      request.log.error(err, "Kirjanpidon poisto epäonnistui");
      return reply.status(500).send({ virhe: "Kirjanpidon poisto epäonnistui" });
    }
    return reply.status(204).send();
  });

  // ── Kirjanpidon käyttöoikeudet ─────────────────────────────────────────────

  // GET /admin/books/:id/users — lista kirjanpidon käyttäjistä ja heidän oikeuksistaan
  server.get<{ Params: { id: string } }>("/books/:id/users", auth, async (request, reply) => {
    const bookId = request.params.id;
    const rivit = (await db.execute(
      sql`SELECT k.id, k.email, k.nimi, kr.oikeudet
          FROM public.kirjanpito_rooli kr
          JOIN public.kayttaja k ON k.id = kr.kayttaja
          WHERE kr.kirjanpito = ${bookId}
          ORDER BY k.email`
    )) as Array<{ id: number; email: string; nimi: string | null; oikeudet: string }>;
    if (!rivit) {
      return reply.status(404).send({ virhe: "Kirjanpitoa ei löydy" });
    }
    return rivit;
  });

  // POST /admin/books/:id/users — lisää tai päivitä käyttäjäoikeudet
  server.post<{ Params: { id: string } }>("/books/:id/users", auth, async (request, reply) => {
    const bookId = request.params.id;
    const body = request.body as { kayttajaId: number; oikeudet: string };
    if (!body.kayttajaId || !body.oikeudet) {
      return reply.status(400).send({ virhe: "kayttajaId ja oikeudet vaaditaan" });
    }
    await db.execute(
      sql`INSERT INTO public.kirjanpito_rooli (kirjanpito, kayttaja, oikeudet)
          VALUES (${bookId}, ${body.kayttajaId}, ${body.oikeudet})
          ON CONFLICT (kirjanpito, kayttaja) DO UPDATE SET oikeudet = EXCLUDED.oikeudet`
    );
    return reply.status(204).send();
  });

  // DELETE /admin/books/:id/users/:userId — poista käyttäjäoikeudet kirjanpidosta
  server.delete<{ Params: { id: string; userId: string } }>(
    "/books/:id/users/:userId",
    auth,
    async (request, reply) => {
      const { id: bookId, userId } = request.params;
      await db.execute(
        sql`DELETE FROM public.kirjanpito_rooli
            WHERE kirjanpito = ${bookId} AND kayttaja = ${Number(userId)}`
      );
      return reply.status(204).send();
    }
  );

  // POST /admin/books/import — luo kirjanpito ja tuo data .kitsas-tiedostosta
  // Käyttää query-parametria: ?tyyppi=yritys|yhdistys|asoy|yksityistalous
  server.post<{ Querystring: { tyyppi?: string } }>(
    "/books/import",
    auth,
    async (request, reply) => {
      reply.raw.setTimeout(300_000); // 5 min isoille tiedostoille

      const data = await request.file();
      if (!data) {
        return reply.status(400).send({ virhe: "Tiedosto puuttuu" });
      }

      if (!data.filename.toLowerCase().endsWith(".kitsas")) {
        data.file.resume();
        return reply.status(422).send({ virhe: "Tiedoston täytyy olla .kitsas-muodossa" });
      }

      const chunks: Buffer[] = [];
      for await (const chunk of data.file) {
        chunks.push(chunk as Buffer);
      }
      const buffer = Buffer.concat(chunks);

      // Validoi kirjanpitotyyppi (oletuksena yritys)
      const TUETUT_TYYPIT: KirjanpitoTyyppi[] = ["yritys", "yhdistys", "asoy", "yksityistalous"];
      const tyyppiParam = request.query.tyyppi ?? "yritys";
      if (!TUETUT_TYYPIT.includes(tyyppiParam as KirjanpitoTyyppi)) {
        return reply.status(400).send({ virhe: "Tuntematon kirjanpitotyyppi" });
      }
      const tyyppi = tyyppiParam as KirjanpitoTyyppi;

      // Lue yrityksen nimi SQLiten Asetus-taulusta
      let nimi: string;
      try {
        const sqliteDb = new Database(buffer, { readonly: true });
        const row = sqliteDb
          .prepare("SELECT arvo FROM Asetus WHERE avain='nimi' LIMIT 1")
          .get() as { arvo: string } | undefined;
        nimi = row?.arvo?.trim() || data.filename.replace(/\.kitsas$/i, "");
        sqliteDb.close();
      } catch {
        nimi = data.filename.replace(/\.kitsas$/i, "");
      }

      const bookId = randomUUID();
      const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;

      try {
        // Luo skeema + DDL ilman tilikarttasiementä
        await luoSkeemaDDL(bookId, nimi, tyyppi, request.user.sub);

        // Aseta search_path kuten multiTenant-plugin tekisi
        await db.execute(sql`SET search_path = ${sql.raw(schemaNimi)}, public`);

        // Tuo kaikki 18 taulua SQLitestä
        const tilasto = await suoritaMigraatio(buffer, bookId, request.log);

        return reply.status(201).send({ id: bookId, nimi, tilasto });
      } catch (err) {
        if (err instanceof MigraatioVirhe) {
          return reply.status(err.statusKoodi).send({ virhe: err.message });
        }
        request.log.error(err, "Kitsas-tuonti (admin) epäonnistui");
        return reply.status(500).send({ virhe: "Tuonti epäonnistui odottamattomaan virheeseen" });
      }
    }
  );
};
