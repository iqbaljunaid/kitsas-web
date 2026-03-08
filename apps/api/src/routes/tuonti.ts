/**
 * Tuonti-reitti — tiedostojen tuonti
 *
 * POST /tuonti/pdf     — PDF-laskun tuonti (multipart)
 * POST /tuonti/tiliote — pankkitiliote TITO tai CSV (multipart)
 */
import type { FastifyPluginAsync } from "fastify";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";
import { parseTito, parseCsvTiliote } from "../services/titoParser.js";
import {
  suoritaMigraatio,
  MigraatioVirhe,
} from "../services/kitsasMigraatio.js";
import { suoritaOcr } from "../services/ocrPalvelu.js";

export const tuontiRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS) };
  const asetusAuth = {
    preHandler: await vaatiKirjanpitoOikeus(Oikeus.ASETUKSET),
  };

  // POST /tuonti/kitsas — .kitsas SQLite-tiedoston tuonti PostgreSQL-kirjanpitoon
  server.post("/tuonti/kitsas", asetusAuth, async (request, reply) => {
    // Laajenna timeout isoille tiedostoille (5 min)
    reply.raw.setTimeout(300_000);

    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ virhe: "Tiedosto puuttuu" });
    }

    if (!data.filename.toLowerCase().endsWith(".kitsas")) {
      data.file.resume(); // tyhjennä stream
      return reply
        .status(422)
        .send({ virhe: "Tiedoston täytyy olla .kitsas-muodossa" });
    }

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer);
    }
    const buffer = Buffer.concat(chunks);

    try {
      const tilasto = await suoritaMigraatio(
        buffer,
        request.bookId as string,
        request.log
      );
      return { ok: true, tilasto };
    } catch (err) {
      if (err instanceof MigraatioVirhe) {
        return reply.status(err.statusKoodi).send({ virhe: err.message });
      }
      request.log.error(err, "Kitsas-migraatio epäonnistui");
      return reply
        .status(500)
        .send({ virhe: "Migraatio epäonnistui odottamattomaan virheeseen" });
    }
  });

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

  // POST /tuonti/ocr — PDF tai kuva → OCR-tunnistus laskukentille
  server.post("/tuonti/ocr", auth, async (request, reply) => {
    // Tesseract-alustus voi kestää → pidennetty timeout
    reply.raw.setTimeout(120_000);

    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ virhe: "Tiedosto puuttuu" });
    }

    const sallitutTyypit = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/jpg",
    ];
    if (!sallitutTyypit.includes(data.mimetype)) {
      data.file.resume();
      return reply.status(422).send({
        virhe: `Tuetut tiedostotyypit: PDF, JPEG, PNG. Saatu: ${data.mimetype}`,
      });
    }

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer);
    }
    const buffer = Buffer.concat(chunks);

    const ehdotus = await suoritaOcr(buffer, data.mimetype, data.filename);
    return ehdotus;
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
