/**
 * Admin-reitit — käyttäjähallinta (vaatii isAdmin)
 * GET    /admin/users         — lista käyttäjistä
 * POST   /admin/users         — luo käyttäjä
 * PUT    /admin/users/:id     — muokkaa käyttäjää
 * DELETE /admin/users/:id     — poista käyttäjä (409 jos rooleja)
 */
import type { FastifyPluginAsync } from "fastify";
import * as argon2 from "argon2";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { vaatiAdmin } from "../auth/middleware.js";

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
};
