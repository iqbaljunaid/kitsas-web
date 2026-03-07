/**
 * Autentikaatio-middleware Fastify-hookkeina.
 * Käytetään preHandler-hookkeina yksittäisissä reiteissä.
 */
import type { FastifyRequest, FastifyReply } from "fastify";
import type { JwtPayload } from "./types.js";
import { onkoOikeutta } from "@kitsas/domain";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

/** Vaadi kirjautuminen */
export async function vaatiKirjautuminen(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch (err) {
    await reply.status(401).send({ virhe: "Kirjautuminen vaaditaan" });
  }
}

/** Vaadi järjestelmäadministraattorin oikeudet */
export async function vaatiAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    await reply.status(401).send({ virhe: "Kirjautuminen vaaditaan" });
    return;
  }
  if (!request.user.isAdmin) {
    await reply.status(403).send({ virhe: "Vaatii järjestelmäadministraattorin oikeudet" });
  }
}

/** Vaadi kirjautuminen + oikeus kirjanpitoon (book-scoped JWT) */
export async function vaatiKirjanpitoOikeus(oikeus: bigint) {
  return async function (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    try {
      await request.jwtVerify();
    } catch {
      await reply.status(401).send({ virhe: "Kirjautuminen vaaditaan" });
      return;
    }

    const { user } = request;
    if (!user.bookId || !user.oikeudet) {
      await reply.status(403).send({ virhe: "Kirjanpito-oikeus puuttuu" });
      return;
    }

    const myonnetyt = BigInt(user.oikeudet);
    if (!onkoOikeutta(myonnetyt, oikeus)) {
      await reply.status(403).send({ virhe: "Riittämätön oikeus" });
    }
  };
}
