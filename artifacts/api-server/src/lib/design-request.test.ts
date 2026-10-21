import { describe, expect, it } from "vitest";
import { validateDesignRequest } from "./design-request";

const base = { platform: " synthetic ", objective: " objective " };
const row = { component: " Synthetic A ", role: "arbitrary role" };
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function accepted(value: Record<string, unknown>) {
  const before = structuredClone(value);
  freeze(value);
  const result = validateDesignRequest(value);
  expect(result.success).toBe(true);
  if (result.success) expect(result.data).toBe(value);
  expect(value).toEqual(before);
}

describe("design request structure", () => {
  it.each([undefined, null, [], "body", 1, false])("rejects non-object body %s", value => {
    expect(validateDesignRequest(value).success).toBe(false);
  });
  for (const key of ["platform", "objective"]) {
    it.each([undefined, null, "", " \t\n", 1, false, [], {}])(`rejects invalid ${key}: %s`, value => {
      expect(validateDesignRequest({ ...base, [key]: value }).success).toBe(false);
    });
  }
  for (const key of ["constraints", "notes"]) {
    it.each([undefined, null, "", " unchanged "])(`preserves optional ${key}: %s`, value => accepted({ ...base, [key]: value }));
    it.each([1, false, [], {}])(`rejects invalid ${key}: %s`, value => expect(validateDesignRequest({ ...base, [key]: value }).success).toBe(false));
  }
  it.each([
    undefined, null, [], [row], [{ ...row, mass_fraction: null }],
    [{ ...row, mass_fraction: 0 }], [{ ...row, mass_fraction: 0.4 }],
    [{ ...row, mass_fraction: 1 }], [{ ...row, mass_fraction: 0.4 }, { ...row, mass_fraction: null }],
    [{ ...row, mass_fraction: 0.4 }, { ...row, mass_fraction: 0.6 }],
    [{ ...row, mass_fraction: 1 }, { ...row, mass_fraction: 1 }],
  ])("preserves composition shape, partial/complete/excess totals and duplicates %#", composition => accepted({ ...base, existingComposition: composition }));
  it.each([{}, "rows", false, [null], [[]], ["row"], [{}], [{ ...row, component: " " }], [{ ...row, component: 2 }], [{ ...row, role: null }], [{ component: "A" }]])("rejects malformed composition %#", composition => {
    expect(validateDesignRequest({ ...base, existingComposition: composition }).success).toBe(false);
  });
  it.each([-0.1, 1.1, "0.4", false, [], {}, NaN, Infinity, -Infinity])("rejects invalid fraction %s (non-finite cases are direct values)", mass_fraction => {
    expect(validateDesignRequest({ ...base, existingComposition: [{ ...row, mass_fraction }] }).success).toBe(false);
  });
  const scalars = ["chamber_pressure_mpa", "storage_temp_c", "nozzle_expansion_ratio", "altitude_km", "charge_mass_g", "of_min", "of_max"];
  for (const key of scalars) {
    it.each([undefined, null, -1, 0, 0.5, 1000])(`preserves scalar ${key}: %s`, value => accepted({ ...base, [key]: value }));
    it.each(["1", false, {}, [], NaN, Infinity, -Infinity])(`rejects malformed scalar ${key}: %s`, value => expect(validateDesignRequest({ ...base, [key]: value }).success).toBe(false));
  }
  for (const key of ["motor_params", "gun_params", "grain_geometry", "custom_jwl"]) {
    it.each([undefined, null, {}])(`accepts absent/partial container ${key}: %s`, value => accepted({ ...base, [key]: value }));
    it.each([[], "object", 1, false])(`rejects container ${key}: %s`, value => expect(validateDesignRequest({ ...base, [key]: value }).success).toBe(false));
  }
  const geometryNumbers = ["outer_diameter_mm", "port_diameter_mm", "segment_length_mm", "n_segments", "n_fins", "n_star_points", "star_half_angle_deg"];
  for (const key of geometryNumbers) {
    it.each([null, "1", false, {}, [], NaN, Infinity])(`rejects geometry leaf ${key}: %s`, value => {
      for (const container of [{ grain_geometry: { [key]: value } }, { motor_params: { grain_geometry: { [key]: value } } }]) {
        expect(validateDesignRequest({ ...base, ...container }).success).toBe(false);
      }
    });
  }
  for (const key of ["bore_diameter_mm", "barrel_length_mm", "projectile_mass_g", "initial_volume_cm3", "friction_coeff"]) {
    it.each([null, "1", false, {}, [], NaN, Infinity])(`rejects gun leaf ${key}: %s`, value => expect(validateDesignRequest({ ...base, gun_params: { [key]: value } }).success).toBe(false));
  }
  it.each(["1", false, {}, [], NaN, Infinity])("rejects motor mass %s", value => expect(validateDesignRequest({ ...base, motor_params: { propellant_mass_kg: value } }).success).toBe(false));
  it.each([undefined, null, {}])("accepts nullable motor geometry %s", value => accepted({ ...base, motor_params: { propellant_mass_kg: null, grain_geometry: value } }));
  it.each([null, 1, false, [], {}])("rejects geometry type %s", value => expect(validateDesignRequest({ ...base, grain_geometry: { geometry_type: value } }).success).toBe(false));
  it.each([null, [], "record", 1, { A: "1" }, { A: null }, { A: false }, { A: {} }, { A: [] }, { A: NaN }, { A: Infinity }, { A: undefined }])("rejects malformed custom records without echoing keys %#", value => {
    const result = validateDesignRequest({ ...base, custom_jwl: { PRIVATE_COMPOUND: value } });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain("PRIVATE_COMPOUND");
  });
  it("preserves unknowns, sparse custom records, arbitrary roles and unconstrained numeric values", () => accepted({
    ...base, existingComposition: [{ ...row, role: "", extra: { retained: true } }],
    unknown: { retained: [1, null] }, initial_temp_c: "uninterpreted", propellant_class: "uninterpreted",
    motor_params: { propellant_mass_kg: -2, grain_geometry: { geometry_type: "new type", ...Object.fromEntries(geometryNumbers.map(key => [key, -0.5])), unknown: [] } },
    gun_params: { initial_volume_cm3: -1, friction_coeff: 100, unknown: {} },
    grain_geometry: {}, charge_mass_g: 0, custom_jwl: { Synthetic: {}, Other: { unknown: 0 } },
  }));
  it("accepts JSON null percentages without guessing whether they originated as NaN", () => accepted(JSON.parse(JSON.stringify({ ...base, existingComposition: [{ ...row, mass_fraction: NaN }] }))));
  it("provides a known field path without echoing the bad value", () => {
    expect(validateDesignRequest({ ...base, existingComposition: [{ ...row, component: " " }] })).toEqual({ success: false, message: "Invalid request: existingComposition[0].component must be a nonblank string" });
  });
});
