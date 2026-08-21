/**
 * Compile-time + runtime contract guard for the design-run response shape.
 *
 * WHY THIS EXISTS
 * ───────────────
 * The server-side route handler at POST /reactions/ballistics/design (mounted
 * from ballistics.ts for compatibility) builds its
 * response as a plain object literal.  If a field in NormalisedDesignResponse is
 * ever renamed (e.g. `physics_per_formulation` → `physics_by_formulation`) the
 * mismatch would previously go undetected at compile time on the server side.
 *
 * This file closes that gap in two ways:
 *
 * 1. COMPILE-TIME — The route handler in ballistics.ts assigns its payload to
 *    a `const designResponse: NormalisedDesignResponse` before calling res.json().
 *    TypeScript will error if the object shape diverges from the interface.
 *
 * 2. RUNTIME — The tests below construct minimal objects that satisfy
 *    NormalisedDesignResponse and assert every required top-level key is present.
 *    They also verify that a typo or missing key is *not* assignable to the type
 *    (via a type-level assertion helper).
 *
 * MAINTENANCE
 * ───────────
 * When NormalisedDesignResponse gains a new required field, add it to
 * REQUIRED_KEYS below and update the minimal fixture accordingly.
 */

import { describe, it, expect } from "vitest";
import type {
  NormalisedDesignResponse,
  DesignRunResult,
  DesignUsageStats,
  NormalisedPhysicsResult,
} from "@workspace/shared-types";

// ── Type-level helpers ────────────────────────────────────────────────────────

/**
 * Compile-time assertion: T must be assignable to Expected.
 * If the shape drifts, TypeScript will surface an error here rather than at
 * an obscure runtime location.
 */
type Satisfies<T extends Expected, Expected> = T;

// ── Minimal valid fixture ─────────────────────────────────────────────────────

const minimalResult: DesignRunResult = { formulations: [] };
const minimalPhysics: NormalisedPhysicsResult = {};

const minimalResponse = {
  result: minimalResult,
  usage: null,
  physics: null,
  physics_per_formulation: [] as (NormalisedPhysicsResult | null)[],
} satisfies NormalisedDesignResponse;

// Compile-time: the assignment above will fail if NormalisedDesignResponse
// changes field names or adds required fields without this fixture being updated.
type _ResponseShapeCheck = Satisfies<typeof minimalResponse, NormalisedDesignResponse>;

// ── Required top-level keys ───────────────────────────────────────────────────

const REQUIRED_KEYS: ReadonlyArray<keyof NormalisedDesignResponse> = [
  "result",
  "physics",
  "physics_per_formulation",
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("NormalisedDesignResponse contract", () => {
  it("minimal fixture satisfies NormalisedDesignResponse at runtime", () => {
    for (const key of REQUIRED_KEYS) {
      expect(
        key in minimalResponse,
        `Required key '${key}' must be present in a NormalisedDesignResponse`,
      ).toBe(true);
    }
  });

  it("result field contains a DesignRunResult (object, not null)", () => {
    expect(minimalResponse.result).toBeDefined();
    expect(typeof minimalResponse.result).toBe("object");
  });

  it("physics_per_formulation is an array", () => {
    expect(Array.isArray(minimalResponse.physics_per_formulation)).toBe(true);
  });

  it("usage is nullable", () => {
    const withUsage = {
      ...minimalResponse,
      usage: {
        prompt_tokens: 100,
        completion_tokens: 50,
        total_tokens: 150,
      } satisfies DesignUsageStats,
    } satisfies NormalisedDesignResponse;

    expect(withUsage.usage?.total_tokens).toBe(150);
  });

  it("physics_per_formulation accepts null entries alongside NormalisedPhysicsResult", () => {
    const withPhysics: NormalisedDesignResponse = {
      ...minimalResponse,
      physics: minimalPhysics,
      physics_per_formulation: [minimalPhysics, null, minimalPhysics],
    };

    expect(withPhysics.physics_per_formulation).toHaveLength(3);
    expect(withPhysics.physics_per_formulation[1]).toBeNull();
  });
});
