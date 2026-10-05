const DENSITY_BASES = new Set([
  "loaded_charge", "theoretical_mixture", "reported_other", "not_applicable", "unknown",
]);

const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const finite = (value) => typeof value === "number" && Number.isFinite(value);

export function validateDetonexComparisonContext(context) {
  const errors = [];
  function object(value, fields, path) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(path + " must be an object");
      return false;
    }
    for (const field of fields) {
      if (!Object.hasOwn(value, field)) errors.push(path + "." + field + " is required");
    }
    for (const field of Object.keys(value).sort()) {
      if (!fields.includes(field)) errors.push(path + "." + field + " is not allowed");
    }
    return true;
  }
  function quantity(value, path, density = false) {
    if (!object(value, density ? ["value", "unit", "basis"] : ["value", "unit"], path)) return;
    if (!finite(value.value) && !(density && value.value === null)) {
      errors.push(path + ".value must be a finite number" + (density ? " or null" : ""));
    }
    if (!hasText(value.unit) && !(density && value.unit === null)) {
      errors.push(path + ".unit must be non-empty text" + (density ? " or null" : ""));
    }
    if (density && !DENSITY_BASES.has(value.basis)) errors.push(path + ".basis is not recognized");
  }
  if (!object(context, ["schema_version", "conditions", "comparison_context"], "detonex_context")) {
    return { valid: false, errors };
  }
  if (!["1.0.0", "1.1.0"].includes(context.schema_version)) {
    errors.push('schema_version must equal "1.0.0" or "1.1.0"');
  }
  if (object(context.conditions, ["initial_temperature", "initial_pressure", "density"], "conditions")) {
    quantity(context.conditions.initial_temperature, "conditions.initial_temperature");
    const pressure = context.conditions.initial_pressure;
    if (context.schema_version === "1.1.0" && pressure?.value === null && pressure?.unit === null) {
      // Unknown pressure is a closed, paired-null object only in v1.1.0.
      // Structural validity does not authorize comparison; the gate still blocks.
      object(pressure, ["value", "unit"], "conditions.initial_pressure");
    } else {
      quantity(pressure, "conditions.initial_pressure");
    }
    quantity(context.conditions.density, "conditions.density", true);
  }
  const fields = ["case_revision", "thermochemical_dataset", "model_or_eos"];
  if (object(context.comparison_context, fields, "comparison_context")) {
    for (const field of fields) {
      const value = context.comparison_context[field];
      if (value !== null && !hasText(value)) {
        errors.push("comparison_context." + field + " must be non-empty text or null");
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
