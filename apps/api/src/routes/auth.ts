/**
 * Autentikaatioreitit
 * POST /api/v1/auth/token      — kirjaudu sisään (palauttaa JWT + refresh-cookie)
 * POST /api/v1/auth/refresh    — uusi access token refresh-cookiella
 * POST /api/v1/auth/logout     — kirjaudu ulos (poistaa refresh-cookie)
 * POST /api/v1/books/:id/access — kirjanpito-scoped JWT (sisältää oikeudet)
 */
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import * as argon2 from "argon2";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

const kirjautumisSchema = z.object({
  email: z.string().email(),
  salasana: z.string().min(8),
});

export const authRoutes: FastifyPluginAsync = async (server) => {
  // POST /api/v1/auth/token
  server.post("/token", async (request, reply) => {
    const body = kirjautumisSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({ virhe: "Virheelliset tunnukset" });
    }

    // TODO: hae käyttäjä tietokannasta public-skeemasta
    // Tässä on placeholder — todellinen toteutus vaatii käyttäjätaulun
    const { email, salasana } = body.data;

    // Placeholder: tarkista käyttäjä (korvaa oikealla kyselyllä)
    const kaytt = (await db.execute(
      sql`SELECT id, email, salasana_hash, on_admin FROM public.kayttaja WHERE email = ${email} LIMIT 1`
    )) as Array<{ id: number; email: string; salasana_hash: string; on_admin: boolean }>;

    if (!kaytt.length) {
      return reply.status(401).send({ virhe: "Virheelliset tunnukset" });
    }

    const row = kaytt[0]!;
    const oikein = await argon2.verify(row.salasana_hash, salasana);
    if (!oikein) {
      return reply.status(401).send({ virhe: "Virheelliset tunnukset" });
    }

    const accessToken = server.jwt.sign(
      { sub: row.id, email: row.email, isAdmin: row.on_admin },
      { expiresIn: "15m" }
    );
    const refreshToken = server.jwt.sign(
      { sub: row.id, email: row.email, type: "refresh", isAdmin: row.on_admin },
      { expiresIn: "7d" }
    );

    reply.setCookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60,
      path: "/api/v1/auth/refresh",
    });

    return { token: accessToken, email: row.email, isAdmin: row.on_admin };
  });

  // POST /api/v1/auth/refresh
  server.post("/refresh", async (request, reply) => {
    const refreshToken = request.cookies["refreshToken"];
    if (!refreshToken) {
      return reply.status(401).send({ virhe: "Refresh token puuttuu" });
    }

    try {
      const payload = server.jwt.verify<{
        sub: number;
        email: string;
        type: string;
        isAdmin?: boolean;
      }>(refreshToken);
      if (payload.type !== "refresh") throw new Error("Väärä tokentyyppi");

      const accessToken = server.jwt.sign(
        { sub: payload.sub, email: payload.email, isAdmin: payload.isAdmin ?? false },
        { expiresIn: "15m" }
      );
      return { token: accessToken, isAdmin: payload.isAdmin ?? false };
    } catch {
      return reply.status(401).send({ virhe: "Virheellinen refresh token" });
    }
  });

  // POST /api/v1/auth/logout
  server.post(
    "/logout",
    { preHandler: vaatiKirjautuminen },
    async (_request, reply) => {
      reply.clearCookie("refreshToken", { path: "/api/v1/auth/refresh" });
      return { ok: true };
    }
  );
};
