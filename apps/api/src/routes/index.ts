import type { FastifyInstance } from "fastify";
import { authRoutes } from "./auth.js";
import { tositeRoutes } from "./tositteet.js";
import { viennitRoutes } from "./viennit.js";
import { kumppanitRoutes } from "./kumppanit.js";
import { liitteetRoutes } from "./liitteet.js";
import { initRoutes } from "./init.js";
import { saldotRoutes } from "./saldot.js";
import { tilikaudetRoutes } from "./tilikaudet.js";
import { asetuksetRoutes } from "./asetukset.js";
import { asiakkaatRoutes } from "./asiakkaat.js";
import { budjettiRoutes } from "./budjetti.js";
import { eraRoutes } from "./era.js";
import { myyntilaskutRoutes } from "./myyntilasku.js";
import { ostolaskutRoutes } from "./ostolasku.js";
import { toimittajatRoutes } from "./toimittajat.js";
import { kohdennusRoutes } from "./kohdennus.js";
import { tuotteetRoutes } from "./tuotteet.js";
import { tilitRoutes } from "./tilit.js";
import { alvRoutes } from "./alv.js";
import { ryhmatRoutes } from "./ryhmat.js";
import { tuontiRoutes } from "./tuonti.js";
import { vakioviiteRoutes } from "./vakioviite.js";
import { infoRoutes } from "./info.js";
import { raporttiRoutes } from "./raportit.js";
import { arkistoRoutes } from "./arkisto.js";
import { tilinpaatosRoutes } from "./tilinpaatos.js";
import { adminRoutes } from "./admin.js";

const API_PREFIX = "/api/v1";
const BOOK_PREFIX = `${API_PREFIX}/books/:bookId`;

export async function setupRoutes(server: FastifyInstance): Promise<void> {
  // Health check — käytetään Docker-healthcheckissä
  server.get(`${API_PREFIX}/health`, async () => ({ ok: true }));

  // Auth (ei kirjanpito-scopea)
  await server.register(authRoutes, { prefix: `${API_PREFIX}/auth` });

  // Kirjanpito-listat
  await server.register(infoRoutes, { prefix: `${API_PREFIX}/books` });

  // Admin — käyttäjähallinta (vaatii isAdmin-lippu tokenissa)
  await server.register(adminRoutes, { prefix: `${API_PREFIX}/admin` });

  // Kaikki kirjanpito-scoped reitit käyttävät :bookId-parametria
  // multiTenant-plugin asettaa search_path automaattisesti
  await server.register(initRoutes, { prefix: BOOK_PREFIX });
  await server.register(tositeRoutes, { prefix: BOOK_PREFIX });
  await server.register(viennitRoutes, { prefix: BOOK_PREFIX });
  await server.register(kumppanitRoutes, { prefix: BOOK_PREFIX });
  await server.register(liitteetRoutes, { prefix: BOOK_PREFIX });
  await server.register(saldotRoutes, { prefix: BOOK_PREFIX });
  await server.register(tilikaudetRoutes, { prefix: BOOK_PREFIX });
  await server.register(asetuksetRoutes, { prefix: BOOK_PREFIX });
  await server.register(asiakkaatRoutes, { prefix: BOOK_PREFIX });
  await server.register(budjettiRoutes, { prefix: BOOK_PREFIX });
  await server.register(eraRoutes, { prefix: BOOK_PREFIX });
  await server.register(myyntilaskutRoutes, { prefix: BOOK_PREFIX });
  await server.register(ostolaskutRoutes, { prefix: BOOK_PREFIX });
  await server.register(toimittajatRoutes, { prefix: BOOK_PREFIX });
  await server.register(kohdennusRoutes, { prefix: BOOK_PREFIX });
  await server.register(tuotteetRoutes, { prefix: BOOK_PREFIX });
  await server.register(tilitRoutes, { prefix: BOOK_PREFIX });
  await server.register(alvRoutes, { prefix: BOOK_PREFIX });
  await server.register(ryhmatRoutes, { prefix: BOOK_PREFIX });
  await server.register(tuontiRoutes, { prefix: BOOK_PREFIX });
  await server.register(vakioviiteRoutes, { prefix: BOOK_PREFIX });
  await server.register(raporttiRoutes, { prefix: BOOK_PREFIX });
  await server.register(arkistoRoutes, { prefix: BOOK_PREFIX });
  await server.register(tilinpaatosRoutes, { prefix: BOOK_PREFIX });
}
