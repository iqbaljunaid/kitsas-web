/**
 * Multi-tenant plugin — asettaa PostgreSQL search_path kirjanpidon skeemaan.
 * Jokaisella kirjanpidolla on oma skeema: book_{uuid}
 */
import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";

declare module "fastify" {
  interface FastifyRequest {
    bookId: string | null;
  }
}

const multiTenantPlugin: FastifyPluginAsync = async (server) => {
  // Lisää bookId pyyntöön URL-parametrista
  server.decorateRequest("bookId", null);

  server.addHook("onRequest", async (request: FastifyRequest) => {
    const params = request.params as Record<string, string>;
    if (params["bookId"]) {
      request.bookId = params["bookId"];
    }
  });

  // Aseta search_path ennen reitinkäsittelyä
  server.addHook("preHandler", async (request) => {
    if (request.bookId) {
      // Sanitoi UUID — salli vain hex ja viivat
      const bookId = request.bookId;
      if (!/^[0-9a-f-]{36}$/.test(bookId)) {
        throw { statusCode: 400, message: "Virheellinen kirjanpidon tunniste" };
      }
      const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;
      // Aseta search_path kyseisen kirjanpidon skeemaan
      await db.execute(sql`SET search_path = ${sql.raw(schemaNimi)}, public`);
    }
  });
};

export { multiTenantPlugin };
export default fp(multiTenantPlugin, { name: "multiTenant" });
