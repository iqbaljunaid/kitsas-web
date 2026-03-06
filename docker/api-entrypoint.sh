#!/bin/sh
# Runs database migrations then starts the API server.
# Retries the DB connection so the container survives a slow Postgres start.
set -e

echo "Odotetaan tietokantayhteyttä..."
until node -e "
  const postgres = (await import('postgres')).default;
  const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 3 });
  await sql\`SELECT 1\`;
  await sql.end();
" 2>/dev/null; do
  echo "Tietokanta ei vielä vastaa — odotetaan 2 s..."
  sleep 2
done

echo "Tietokanta valmis. Suoritetaan migraatiot..."
node dist/db/migrate.js

echo "Käynnistetään API..."
exec node dist/index.js
