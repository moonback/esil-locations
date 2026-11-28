import { describe, expect, it } from "vitest";
import { PERMISSIONS, can } from "@/lib/auth/permissions";

describe("permissions du back-office", () => {
  it("donne tous les droits à l'administrateur", () => {
    for (const p of Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]) expect(can("ADMIN", p)).toBe(true);
  });
  it("limite l'éditeur à la gestion courante", () => {
    expect(can("EDITOR", "products:manage")).toBe(true);
    expect(can("EDITOR", "quotes:update")).toBe(true);
    expect(can("EDITOR", "content:manage")).toBe(true);
    expect(can("EDITOR", "products:delete")).toBe(false);
    expect(can("EDITOR", "quotes:delete")).toBe(false);
    expect(can("EDITOR", "users:manage")).toBe(false);
    expect(can("EDITOR", "settings:manage")).toBe(false);
    expect(can("EDITOR", "import:run")).toBe(false);
    expect(can("EDITOR", "redirects:manage")).toBe(false);
  });
  it("refuse tout sans rôle", () => {
    expect(can(null, "dashboard:view")).toBe(false);
    expect(can(undefined, "quotes:view")).toBe(false);
  });
});
