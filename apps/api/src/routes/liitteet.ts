/**
 * Liitteet-reitti — tositteen liitetiedostot (S3-pohjainen)
 * GET    /tositteet/:id/liitteet          — lista liitteistä
 * GET    /liitteet/:id/url               — 15 min presigned URL
 * POST   /tositteet/:id/liitteet         — lataa uusi liite (multipart)
 * DELETE /liitteet/:id                   — poista liite
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { liite } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";

const s3 = new S3Client({
  region: process.env["S3_REGION"] ?? "auto",
  endpoint: process.env["S3_ENDPOINT"] ?? "http://localhost:9000",
  credentials: {
    accessKeyId: process.env["S3_ACCESS_KEY"] ?? "minioadmin",
    secretAccessKey: process.env["S3_SECRET_KEY"] ?? "minioadmin",
  },
  forcePathStyle: true,
});

const BUCKET = process.env["S3_BUCKET"] ?? "kitsas-liitteet";

export const liitteetRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS) };

  // GET /tositteet/:id/liitteet
  server.get<{ Params: { id: string } }>(
    "/tositteet/:id/liitteet",
    luku,
    async (request) => {
      const tositeId = parseInt(request.params.id, 10);
      return db
        .select({
          id: liite.id,
          nimi: liite.nimi,
          roolinimi: liite.roolinimi,
          tyyppi: liite.tyyppi,
          sha: liite.sha,
        })
        .from(liite)
        .where(eq(liite.tosite, tositeId));
    }
  );

  // GET /liitteet/:id/url — presigned URL (15 min)
  server.get<{ Params: { id: string } }>(
    "/liitteet/:id/url",
    luku,
    async (request, reply) => {
      const [l] = await db
        .select()
        .from(liite)
        .where(eq(liite.id, parseInt(request.params.id, 10)));
      if (!l?.storageKey)
        return reply.status(404).send({ virhe: "Liitettä ei löydy" });

      const url = await getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: BUCKET, Key: l.storageKey }),
        { expiresIn: 900 }
      );
      return { url };
    }
  );

  // POST /tositteet/:id/liitteet — multipart upload
  server.post<{ Params: { id: string } }>(
    "/tositteet/:id/liitteet",
    kirjoitus,
    async (request, reply) => {
      const tositeId = parseInt(request.params.id, 10);
      const data = await request.file();
      if (!data) return reply.status(400).send({ virhe: "Tiedosto puuttuu" });

      const chunks: Buffer[] = [];
      for await (const chunk of data.file) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      const sha = createHash("sha256").update(buffer).digest("hex");
      const storageKey = `${tositeId}/${sha}-${data.filename}`;

      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: storageKey,
          Body: buffer,
          ContentType: data.mimetype,
        })
      );

      const [uusi] = await db
        .insert(liite)
        .values({
          tosite: tositeId,
          nimi: data.filename,
          tyyppi: data.mimetype,
          sha,
          storageKey,
        })
        .returning({ id: liite.id });

      return reply.status(201).send({ id: uusi?.id, sha });
    }
  );

  // DELETE /liitteet/:id
  server.delete<{ Params: { id: string } }>(
    "/liitteet/:id",
    kirjoitus,
    async (request, reply) => {
      const [l] = await db
        .select()
        .from(liite)
        .where(eq(liite.id, parseInt(request.params.id, 10)));
      if (!l) return reply.status(404).send({ virhe: "Liitettä ei löydy" });

      if (l.storageKey) {
        await s3.send(
          new DeleteObjectCommand({ Bucket: BUCKET, Key: l.storageKey })
        );
      }

      await db.delete(liite).where(eq(liite.id, l.id));
      return reply.status(204).send();
    }
  );
};
