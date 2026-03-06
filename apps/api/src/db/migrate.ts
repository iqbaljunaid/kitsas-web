/**
 * Suorita migraatiot: pnpm db:migrate
 * Luo myös public-skeemaan yleiset taulut (käyttäjät, kirjanpidot).
 */
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const connectionString =
  process.env["DATABASE_URL"] ??
  "postgresql://kitsas:kitsas@localhost:5432/kitsas";

const queryClient = postgres(connectionString, { max: 1 });
const db = drizzle(queryClient);

await migrate(db, {
  migrationsFolder: join(__dirname, "migrations"),
});

console.log("Migraatiot suoritettu.");
await queryClient.end();
