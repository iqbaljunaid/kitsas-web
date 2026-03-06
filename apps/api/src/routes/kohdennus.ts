import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kohdennus } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const kohdennusRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  server.get("/kohdennus", auth, async () => {
    return db.select().from(kohdennus).orderBy(kohdennus.id);
  });

  server.post("/kohdennus", auth, async (request, reply) => {
    const body = request.body as {
      tyyppi: number;
      kuuluu?: number;
      json?: string;
    };
    const [uusi] = await db.insert(kohdennus).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { id: string } }>(
    "/kohdennus/:id",
    auth,
    async (request) => {
      const id = parseInt(request.params.id, 10);
      const body = request.body as { json?: string };
      await db.update(kohdennus).set(body).where(eq(kohdennus.id, id));
      return { id };
    }
  );

  server.delete<{ Params: { id: string } }>(
    "/kohdennus/:id",
    auth,
    async (request, reply) => {
      await db
        .delete(kohdennus)
        .where(eq(kohdennus.id, parseInt(request.params.id, 10)));
      return reply.status(204).send();
    }
  );
};
