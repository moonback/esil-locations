import { execSync } from "node:child_process";
import { Client } from "pg";
import { E2E_DATABASE_URL } from "../../playwright.config";

/** Crée (si besoin) puis réinitialise la base E2E et y place un jeu de données de test. */
export default async function globalSetup() {
  const url = new URL(E2E_DATABASE_URL);
  const dbName = url.pathname.slice(1);
  if (!dbName.includes("e2e")) throw new Error("E2E_DATABASE_URL doit désigner une base dédiée aux tests E2E.");
  const admin = new URL(E2E_DATABASE_URL);
  admin.pathname = "/postgres";
  const pg = new Client({ connectionString: admin.toString() });
  await pg.connect();
  const exists = await pg.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (!exists.rowCount) await pg.query(`CREATE DATABASE "${dbName.replace(/"/g, "")}"`);
  await pg.end();

  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL }, stdio: "pipe" });
  execSync("npx tsx tests/e2e/seed-e2e.ts", { env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL }, stdio: "inherit" });
}
