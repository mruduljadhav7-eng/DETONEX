import schema from "./schema/parameter-coverage.schema.json" with { type: "json" };

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// This private walker implements only the keywords used in the local contract.
// It does not fetch schemas or claim to be a general JSON Schema implementation.
function checkStructure(value, rule, path, errors) {
  if (rule.$ref) {
    checkStructure(value, schema.$defs[rule.$ref.slice("#/$defs/".length)], path, errors);
    return;
  }
  if (Object.hasOwn(rule, "const") && value !== rule.const) {
    errors.push(path + " must be " + JSON.stringify(rule.const));
  }
  if (rule.enum && !rule.enum.includes(value)) {
    errors.push(path + " must be one of: " + rule.enum.join(", "));
  }
  if (rule.type === "object") {
    if (!isObject(value)) {
      errors.push(path + " must be an object");
      return;
    }
    for (const key of rule.required) {
      if (!Object.hasOwn(value, key)) errors.push(path + "." + key + " is required");
    }
    for (const key of Object.keys(value).sort()) {
      if (!Object.hasOwn(rule.properties, key)) errors.push(path + "." + key + " is not allowed");
    }
    for (const [key, child] of Object.entries(rule.properties)) {
      if (Object.hasOwn(value, key)) checkStructure(value[key], child, path + "." + key, errors);
    }
  } else if (rule.type === "array") {
    if (!Array.isArray(value)) {
      errors.push(path + " must be an array");
      return;
    }
    if (value.length < rule.minItems) {
      errors.push(path + " must contain at least " + rule.minItems + " entry");
    }
    // All uniqueItems arrays in this contract contain only strings.
    if (rule.uniqueItems && new Set(value).size !== value.length) {
      errors.push(path + " must not contain duplicates");
    }
    value.forEach((entry, index) => checkStructure(entry, rule.items, path + "[" + index + "]", errors));
  } else if (rule.type === "string") {
    if (typeof value !== "string") {
      errors.push(path + " must be a string");
    } else if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
      errors.push(path + " must be " + (rule.pattern === "\\S" ? "nonblank text" : "a lowercase snake_case identifier"));
    }
  } else if (rule.type === "boolean" && typeof value !== "boolean") {
    errors.push(path + " must be a boolean");
  }
}

function indexIds(entries, key, path, errors) {
  const ids = new Set();
  entries.forEach((entry, index) => {
    if (ids.has(entry[key])) errors.push(path + "[" + index + "]." + key + " duplicates " + entry[key]);
    ids.add(entry[key]);
  });
  return ids;
}

function checkReferences(references, ids, path, errors) {
  references.forEach((id, index) => {
    if (!ids.has(id)) errors.push(path + "[" + index + "] references unknown ID " + id);
  });
}

export function validateParameterCoverage(specification) {
  const errors = [];
  checkStructure(specification, schema, "specification", errors);
  // Cross-reference checks only run on structurally well-formed metadata.
  if (errors.length) return { valid: false, errors };

  const sources = indexIds(specification.source_families, "source_family_id", "source_families", errors);
  const parameters = indexIds(specification.parameters, "parameter_id", "parameters", errors);
  const outputs = indexIds(specification.structured_outputs, "structured_output_id", "structured_outputs", errors);
  indexIds(specification.visualizations, "visualization_id", "visualizations", errors);
  const claimedConcepts = new Set();

  specification.parameters.forEach((parameter, index) => {
    const path = "parameters[" + index + "]";
    checkReferences(parameter.source_families, sources, path + ".source_families", errors);
    const attributedSources = new Set();
    parameter.source_concepts.forEach((concept, conceptIndex) => {
      const conceptPath = path + ".source_concepts[" + conceptIndex + "]";
      if (!parameter.source_families.includes(concept.source_family_id)) {
        errors.push(conceptPath + ".source_family_id must occur in this parameter's source_families");
      }
      const key = concept.source_family_id + ":" + concept.concept_id;
      if (claimedConcepts.has(key)) errors.push(conceptPath + " duplicates source concept " + key);
      claimedConcepts.add(key);
      attributedSources.add(concept.source_family_id);
    });
    for (const source of parameter.source_families) {
      if (!attributedSources.has(source)) errors.push(path + ".source_concepts is missing attribution for " + source);
    }
  });

  specification.structured_outputs.forEach((output, index) => {
    const path = "structured_outputs[" + index + "]";
    checkReferences(output.source_families, sources, path + ".source_families", errors);
    checkReferences(output.related_parameter_ids, parameters, path + ".related_parameter_ids", errors);
    indexIds(output.columns, "column_id", path + ".columns", errors);
    if (output.dynamic_species !== (output.data_shape === "species_series")) {
      errors.push(path + ".dynamic_species must be true exactly for species_series outputs");
    }
  });

  specification.visualizations.forEach((visualization, index) => {
    const path = "visualizations[" + index + "]";
    if (visualization.source_or_requirement_origin !== "user_requirement"
        && !sources.has(visualization.source_or_requirement_origin)) {
      errors.push(path + ".source_or_requirement_origin must reference a source family or user_requirement");
    }
    checkReferences(visualization.related_parameter_ids, parameters, path + ".related_parameter_ids", errors);
    checkReferences(visualization.related_structured_output_ids, outputs, path + ".related_structured_output_ids", errors);
  });
  return { valid: errors.length === 0, errors };
}
