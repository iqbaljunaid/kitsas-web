/**
 * Info-reitti — palvelininfo ja kirjanpitolista
 * GET /api/v1/books       — käyttäjän kirjanpidot
 * GET /api/v1/books/:id   — kirjanpidon perustiedot
 * POST /api/v1/books/:id/access — kirjanpito-scoped JWT
 */
import type { FastifyPluginAsync } from "fastify";
import { vaatiKirjautuminen } from "../auth/middleware.js";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { Oikeus } from "@kitsas/domain";

export const infoRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  // GET /api/v1/books — kirjautuneelle käyttäjälle myönnetyt kirjanpidot
  server.get("/", auth, async (request) => {
    const { user } = request;
    // Hae käyttäjän kirjanpidot public.kirjanpito-taulusta
    const kirjanpidot = (await db.execute(
      sql`SELECT k.id, k.nimi, k.tyyppi, kr.oikeudet
          FROM public.kirjanpito k
          JOIN public.kirjanpito_rooli kr ON kr.kirjanpito = k.id
          WHERE kr.kayttaja = ${user.sub}`
    )) as Array<{ id: string; nimi: string; tyyppi: string; oikeudet: string }>;
    return kirjanpidot;
  });

  // POST /api/v1/books/:id/access — luo kirjanpito-scoped JWT
  server.post<{ Params: { id: string } }>(
    "/:id/access",
    auth,
    async (request, reply) => {
      const { user } = request;
      const bookId = request.params.id;

      // Tarkista oikeudet
      const rooli = (await db.execute(
        sql`SELECT oikeudet FROM public.kirjanpito_rooli
            WHERE kirjanpito = ${bookId} AND kayttaja = ${user.sub}
            LIMIT 1`
      )) as Array<{ oikeudet: string }>;

      if (!rooli.length) {
        return reply.status(403).send({ virhe: "Ei oikeutta kirjanpitoon" });
      }

      const oikeudet = rooli[0]!.oikeudet;

      const bookToken = server.jwt.sign(
        {
          sub: user.sub,
          email: user.email,
          bookId,
          oikeudet,
        },
        { expiresIn: "15m" }
      );

      return { token: bookToken };
    }
  );
};
