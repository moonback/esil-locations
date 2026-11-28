import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * DATABASE_URL n'est pas requise pour `prisma generate` (installation, build d'image),
 * mais l'est pour les migrations et le seed : Prisma signale alors son absence.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  ...(process.env.DATABASE_URL ? { datasource: { url: process.env.DATABASE_URL } } : {}),
});
