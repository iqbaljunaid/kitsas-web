import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import multipart from "@fastify/multipart";
import { multiTenantPlugin } from "./multiTenant.js";

export async function setupPlugins(server: FastifyInstance): Promise<void> {
  // CORS
  await server.register(cors, {
    origin: process.env["ALLOWED_ORIGINS"]?.split(",") ?? ["http://localhost:5173"],
    credentials: true,
  });

  // Cookies (httpOnly refresh token)
  await server.register(cookie, {
    secret: process.env["COOKIE_SECRET"] ?? "muuta-tama-tuotannossa",
  });

  // JWT
  await server.register(jwt, {
    secret: process.env["JWT_SECRET"] ?? "muuta-tama-tuotannossa",
    sign: { expiresIn: "15m" },
  });

  // Rate limiting
  await server.register(rateLimit, {
    max: Number(process.env["RATE_LIMIT_MAX"] ?? 2000),
    timeWindow: "1 minute",
  });

  // Multipart (tiedostolataukset)
  await server.register(multipart, {
    limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  });

  // Multi-tenant plugin (asettaa search_path per pyyntö)
  await server.register(multiTenantPlugin);
}
