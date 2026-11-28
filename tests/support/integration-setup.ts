import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { vi } from "vitest";
import { TEST_DATABASE_URL } from "./env";

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.AUTH_SECRET = "integration-secret-0123456789abcdef";
process.env.EMAIL_PROVIDER = "console";
process.env.UPLOAD_DIR = path.join(mkdtempSync(path.join(os.tmpdir(), "esil-test-")), "uploads");
process.env.IMPORT_IMAGE_ALLOWED_HOSTS = "esil-locations.com";

// Hors de Next.js : le cache de rendu n'existe pas.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.spyOn(console, "info").mockImplementation(() => undefined);
