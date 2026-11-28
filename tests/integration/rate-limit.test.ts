import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit } from "@/lib/services/rate-limit";
import { resetDatabase } from "../support/db";

describe("limitation de débit (PostgreSQL)", () => {
  beforeEach(resetDatabase);

  it("bloque au-delà de la limite puis repart après la fenêtre", async () => {
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push((await rateLimit("t:ip", 3, 60_000)).allowed);
    expect(results).toEqual([true, true, true, false]);
    expect((await rateLimit("t:autre-ip", 3, 60_000)).allowed).toBe(true);
    await rateLimit("t:court", 1, 1);
    await new Promise((r) => setTimeout(r, 20));
    expect((await rateLimit("t:court", 1, 1)).allowed).toBe(true);
  });
});
