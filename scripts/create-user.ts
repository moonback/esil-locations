/**
 * Création d'un compte du back-office en ligne de commande.
 * Usage : npm run user:create -- --email=jean@exemple.fr --name="Jean" --role=ADMIN
 * Le mot de passe est demandé de façon interactive (jamais passé en argument).
 */
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name") ?? "Utilisateur";
  const role = arg("role") === "ADMIN" ? "ADMIN" : "EDITOR";
  if (!email) throw new Error("--email est requis");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const password = await rl.question("Mot de passe (12 caractères min., majuscules, minuscules, chiffres) : ");
  rl.close();
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error("Mot de passe trop faible.");
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }) });
  await prisma.user.upsert({
    where: { email },
    update: { name, role, passwordHash: await bcrypt.hash(password, 12), isActive: true, failedLogins: 0, lockedUntil: null },
    create: { email, name, role, passwordHash: await bcrypt.hash(password, 12) },
  });
  await prisma.$disconnect();
  console.log(`✔ Compte ${role} prêt : ${email}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
