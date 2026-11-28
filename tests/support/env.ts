/** Base dédiée aux tests d'intégration (jamais la base de développement). */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://esil:esil@localhost:5432/esil_test?schema=public";
