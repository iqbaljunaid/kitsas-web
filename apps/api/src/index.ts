import Fastify from "fastify";
import { setupPlugins } from "./plugins/index.js";
import { setupRoutes } from "./routes/index.js";

// BigInt-serialisointi JSON-vastauksiin (debet/kredit sentit)
(BigInt.prototype as unknown as Record<string, unknown>)["toJSON"] = function () {
  return Number(this);
};

const isDev = process.env["NODE_ENV"] === "development";
const server = Fastify({
  logger: isDev
    ? {
        level: process.env["LOG_LEVEL"] ?? "info",
        transport: {
          target: "pino-pretty",
          options: { translateTime: "HH:MM:ss" },
        },
      }
    : { level: process.env["LOG_LEVEL"] ?? "info" },
});

async function main(): Promise<void> {
  await setupPlugins(server);
  await setupRoutes(server);

  const host = process.env["HOST"] ?? "0.0.0.0";
  const port = parseInt(process.env["PORT"] ?? "3001", 10);

  await server.listen({ host, port });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
