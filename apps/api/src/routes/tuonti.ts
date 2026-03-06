/**
 * Tuonti-reitti — tiedostojen tuonti
 *
 * POST /tuonti/pdf     — PDF-laskun tuonti (multipart)
 * POST /tuonti/tiliote — pankkitiliote TITO tai CSV (multipart)
 */
import type { FastifyPluginAsync } from "fastify";
import { vaatiKirjautuminen } from "../auth/middleware.js";
import { parseTito, parseCsvTiliote } from "../services/titoParser.js";

export const tuontiRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  // POST /tuonti/pdf — tuo PDF-lasku
  server.post("/tuonti/pdf", auth, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ virhe: "PDF-tiedosto puuttuu" });
    }

    // Lue tiedoston sisältö bufferiin
    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer);
    }
    const buffer = Buffer.concat(chunks);

    // Etsi tekstiä PDF:stä — yksinkertainen heuristiikka
    // Etsitään BT ... ET -lohkoja (PDF-tekstitoisteet)
    const tekstiPalat: string[] = [];
    const pdfteksti = buffer.toString("latin1");
    const btMatches = pdfteksti.matchAll(/BT\s*([\s\S]*?)\s*ET/g);
    for (const match of btMatches) {
      const lohko = match[1] ?? "";
      // Etsitään Tj ja TJ operaattorit
      const tjMatches = lohko.matchAll(/\(([^)]*)\)\s*Tj/g);
      for (const tj of tjMatches) {
        tekstiPalat.push(tj[1] ?? "");
      }
    }

    // Hae yhteinen summa (euromuoto: 1.234,56 tai 1234.56)
    const kokoTeksti = tekstiPalat.join(" ");
    const summaMatcher = kokoTeksti.match(/(\d{1,6}[.,]\d{2})\s*(?:EUR|€)/i);
    const brutto = summaMatcher
      ? Math.round(parseFloat(summaMatcher[1]!.replace(",", ".")) * 100)
      : null;

    // Hae päivämäärä (DD.MM.YYYY tai YYYY-MM-DD)
    const pvmMatcher =
      kokoTeksti.match(/(\d{2})\.(\d{2})\.(\d{4})/) ??
      kokoTeksti.match(/(\d{4})-(\d{2})-(\d{2})/);
    let pvm: string | null = null;
    if (pvmMatcher) {
      if (pvmMatcher[0]?.includes("-")) {
        pvm = pvmMatcher[0];
      } else {
        pvm = `${pvmMatcher[3]}-${pvmMatcher[2]}-${pvmMatcher[1]}`;
      }
    }

    // Hae viitenumero (RF-viite tai numerojonot 4-20 merkkiä)
    const viiteMatcher =
      kokoTeksti.match(/RF\d{2}\s*\d{6,}/) ??
      kokoTeksti.match(/(?:Viite|Ref\.|Viitenumero)[:\s]+(\d[\d\s]{3,19}\d)/i);
    const viite = viiteMatcher?.[1]?.replace(/\s/g, "") ?? null;

    return {
      tiedosto: data.filename,
      mimetype: data.mimetype,
      koko: buffer.length,
      ehdotus: {
        pvm,
        brutto,
        viite,
        otsikko: data.filename.replace(/\.pdf$/i, ""),
      },
      tekstiPaloja: tekstiPalat.length,
    };
  });

  // POST /tuonti/tiliote — pankkitiliote (TITO tai CSV)
  server.post("/tuonti/tiliote", auth, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ virhe: "Tiliote-tiedosto puuttuu" });
    }

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer);
    }
    const sisalto = Buffer.concat(chunks).toString("utf-8");

    let tulos;
    if (sisalto.startsWith("T00") || sisalto.includes("\nT10")) {
      // TITO-formaatti
      tulos = parseTito(sisalto);
    } else {
      // Oletetaan CSV
      tulos = parseCsvTiliote(sisalto);
    }

    return {
      tiedosto: data.filename,
      ...tulos,
      yhteensa: {
        tapahtumat: tulos.tapahtumat.length,
        tulot: tulos.tapahtumat
          .filter((t) => t.summa > 0)
          .reduce((s, t) => s + t.summa, 0),
        menot: tulos.tapahtumat
          .filter((t) => t.summa < 0)
          .reduce((s, t) => s + Math.abs(t.summa), 0),
      },
    };
  });
};
