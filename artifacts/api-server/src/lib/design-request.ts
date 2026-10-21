type RecordValue = Record<string, unknown>;
type Validation = { success: true; data: RecordValue } | { success: false; message: string };

const object = (value: unknown): value is RecordValue =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const nonblank = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const invalid = (path: string, expectation: string): Validation =>
  ({ success: false, message: `Invalid request: ${path} must be ${expectation}` });

const geometryNumbers = ["outer_diameter_mm", "port_diameter_mm", "segment_length_mm", "n_segments", "n_fins", "n_star_points", "star_half_angle_deg"];
const gunNumbers = ["bore_diameter_mm", "barrel_length_mm", "projectile_mass_g", "initial_volume_cm3", "friction_coeff"];

function numericFields(record: RecordValue, keys: string[], prefix = "", nullable = false): Validation | undefined {
  for (const key of keys) {
    const value = record[key];
    if (value === undefined || (nullable && value === null)) continue;
    if (!finite(value)) return invalid(`${prefix}${key}`, nullable ? "a finite number or null" : "a finite number");
  }
  return undefined;
}

function geometry(value: unknown, path: string): Validation | undefined {
  if (value == null) return;
  if (!object(value)) return invalid(path, "an object or null");
  if (value.geometry_type !== undefined && typeof value.geometry_type !== "string") {
    return invalid(`${path}.geometry_type`, "a string");
  }
  return numericFields(value, geometryNumbers, `${path}.`);
}

/** Structural design validation, deliberately distinct from evaluation readiness.
 * No defaults, coercion, trimming, total checks or input copying. Unknown fields
 * (including unforwarded initial_temp_c / selected class) remain uninterpreted.
 */
export function validateDesignRequest(input: unknown): Validation {
  if (!object(input)) return invalid("body", "a non-null object");
  for (const key of ["platform", "objective"]) {
    if (!nonblank(input[key])) return invalid(key, "a nonblank string");
  }
  for (const key of ["constraints", "notes"]) {
    if (input[key] != null && typeof input[key] !== "string") return invalid(key, "a string or null");
  }
  const rows = input.existingComposition;
  if (rows != null) {
    if (!Array.isArray(rows)) return invalid("existingComposition", "an array or null");
    for (let index = 0; index < rows.length; index++) {
      const row: unknown = rows[index];
      const path = `existingComposition[${index}]`;
      if (!object(row)) return invalid(path, "an object");
      if (!nonblank(row.component)) return invalid(`${path}.component`, "a nonblank string");
      if (typeof row.role !== "string") return invalid(`${path}.role`, "a string");
      if (row.mass_fraction != null && (!finite(row.mass_fraction) || row.mass_fraction < 0 || row.mass_fraction > 1)) {
        return invalid(`${path}.mass_fraction`, "a finite number between 0 and 1 or null");
      }
    }
  }
  // These route-level scalars already use defaults or null-as-absent branches.
  const numericError = numericFields(input, ["chamber_pressure_mpa", "storage_temp_c", "nozzle_expansion_ratio", "altitude_km", "charge_mass_g", "of_min", "of_max"], "", true);
  if (numericError) return numericError;
  const legacyGeometryError = geometry(input.grain_geometry, "grain_geometry");
  if (legacyGeometryError) return legacyGeometryError;
  if (input.motor_params != null) {
    if (!object(input.motor_params)) return invalid("motor_params", "an object or null");
    // The route explicitly treats a null motor mass as absent during precompute.
    const massError = numericFields(input.motor_params, ["propellant_mass_kg"], "motor_params.", true);
    if (massError) return massError;
    const geometryError = geometry(input.motor_params.grain_geometry, "motor_params.grain_geometry");
    if (geometryError) return geometryError;
  }
  if (input.gun_params != null) {
    if (!object(input.gun_params)) return invalid("gun_params", "an object or null");
    const gunError = numericFields(input.gun_params, gunNumbers, "gun_params.");
    if (gunError) return gunError;
  }
  if (input.custom_jwl != null) {
    if (!object(input.custom_jwl)) return invalid("custom_jwl", "an object or null");
    // Never include user-controlled compound/parameter keys in new errors.
    for (const record of Object.values(input.custom_jwl)) {
      if (!object(record)) return invalid("custom_jwl records", "non-null objects");
      for (const value of Object.values(record)) {
        if (!finite(value)) return invalid("custom_jwl record values", "finite numbers");
      }
    }
  }
  return { success: true, data: input };
}
