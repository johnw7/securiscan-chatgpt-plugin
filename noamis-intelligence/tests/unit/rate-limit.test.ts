import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimit } from "@/server/rate-limit";

beforeEach(() => resetRateLimit());

describe("rateLimit", () => {
  it("bloque après le maximum, puis libère après la fenêtre", () => {
    for (let i = 0; i < 5; i++) expect(rateLimit("k", 5, 1000, 0)).toBe(true);
    expect(rateLimit("k", 5, 1000, 10)).toBe(false);
    expect(rateLimit("k", 5, 1000, 1500)).toBe(true);
  });
  it("isole les clés", () => {
    for (let i = 0; i < 5; i++) rateLimit("a", 5, 1000, 0);
    expect(rateLimit("a", 5, 1000, 1)).toBe(false);
    expect(rateLimit("b", 5, 1000, 1)).toBe(true);
  });
});
