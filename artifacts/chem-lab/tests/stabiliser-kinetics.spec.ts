import { test, expect } from "@playwright/test";
import { CLIENT_STAB_KINETICS, resolveKinetics, type KineticsConfidence } from "../src/lib/stabiliserKinetics";

const VALID_CONFIDENCE: KineticsConfidence[] = ["high", "medium", "low"];

test.describe("stabiliserKinetics module", () => {
  test("every entry has a valid confidence rating", () => {
    const entries = Object.entries(CLIENT_STAB_KINETICS);
    expect(entries.length).toBeGreaterThan(0);

    for (const [key, entry] of entries) {
      expect(
        VALID_CONFIDENCE,
        `Entry "${key}" has an invalid or missing confidence: "${entry.confidence}"`,
      ).toContain(entry.confidence);
    }
  });

  test("every entry has positive ea and finite lnA", () => {
    for (const [key, entry] of Object.entries(CLIENT_STAB_KINETICS)) {
      expect(entry.ea, `Entry "${key}" ea must be > 0`).toBeGreaterThan(0);
      expect(Number.isFinite(entry.lnA), `Entry "${key}" lnA must be finite`).toBe(true);
    }
  });

  test("resolveKinetics matches by substring (case-insensitive)", () => {
    const kin = resolveKinetics("DPA stabiliser grade A");
    expect(kin).not.toBeNull();
    expect(kin!.confidence).toBe("high");
  });

  test("resolveKinetics returns null for unknown stabiliser", () => {
    expect(resolveKinetics("unknown compound X")).toBeNull();
    expect(resolveKinetics(null)).toBeNull();
    expect(resolveKinetics(undefined)).toBeNull();
    expect(resolveKinetics("")).toBeNull();
  });

  test("resolveKinetics returns null for blend names — never substring-matches single-species keys", () => {
    // These blend names contain single-species key substrings ("dpa", "ndpa") that would
    // previously match via the includes() loop — the "Blend:" guard must short-circuit first.
    expect(resolveKinetics("Blend: DPA + NDPA")).toBeNull();
    expect(resolveKinetics("Blend: DPA + EC")).toBeNull();
    expect(resolveKinetics("Blend: EC + Akardite II")).toBeNull();
    expect(resolveKinetics("blend: DPA + NDPA")).toBeNull();
    expect(resolveKinetics("BLEND: MNA + PBN")).toBeNull();
    // Any string starting with "Blend:" (case-insensitive prefix) must return null.
    expect(resolveKinetics("blend:anything")).toBeNull();
  });
});
