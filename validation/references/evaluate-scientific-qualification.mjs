// Pure evaluation of authenticated snapshots; source claims remain human declarations.
import { resolveVerifiedQualificationArtifact as select } from "./read-qualification-artifacts.mjs";
import { QUALIFICATION_DIMENSIONS, QUALIFICATION_PROFILE, QUALIFICATION_SCHEMA_VERSION,
  validateScientificQualification } from "./validate-scientific-qualification.mjs";
import { QUALIFICATION_RESULT_SCHEMA_VERSION, validateScientificQualificationResult } from "./validate-scientific-qualification-result.mjs";
import { validateScientificQualificationEvidence } from "./validate-scientific-qualification-evidence.mjs";

export const SCIENTIFIC_QUALIFICATION_EVALUATOR_VERSION = "scientific-qualification-evaluator-1";
const sides = ["subject", "reference"];
const identity = "IDENTITY_ATTESTATION";
const endpoint = (role, selector) => ({ role, selector });
const rule = (kind, subject, reference, claims = [identity], exact = true, na = false) =>
  ({ kind, subject, reference, claims, exact, not_applicable: na });
const execution = selector => endpoint("execution_record", selector);
const reference = selector => endpoint("reference_case", selector);
const context = selector => endpoint("comparison_context", selector);
const recorded = selector => endpoint("recorded_output", selector);
// $output means precisely the assessment_pair selected output, never a wildcard.
// A null endpoint explicitly denies an authoritative source path in this profile.
export const SCIENTIFIC_QUALIFICATION_POLICY = freeze({
  species_identity: rule("string", execution("/input_identity/species"), null, [identity], false),
  quantity_identity: rule("string", execution("/helper_identity/quantity_description"), null, [identity], false),
  temperature: rule("number", execution("/input_identity/temperature_K"), reference("/conditions/initial_temperature/value")),
  initial_pressure: rule("number", context("/conditions/initial_pressure/value"), reference("/conditions/initial_pressure/value")),
  standard_pressure: rule("unavailable", null, null, [], false),
  standard_state: rule("unavailable", null, null, [], false),
  reference_state: rule("unavailable", null, null, [], false),
  unit: rule("string", recorded("$output/unit"), reference("$output/unit")),
  amount_basis: rule("unavailable", null, null, [], false),
  material_scope: rule("unavailable", null, null, [], false),
  sign_convention: rule("string", recorded("$output/sign_convention"), reference("$output/sign_convention"), [identity, "NOT_APPLICABLE_ATTESTATION"], true, true),
  thermochemical_dataset: rule("string", null, reference("/comparison_context/thermochemical_dataset"), [identity], false),
  scientific_model: rule("string", execution("/helper_identity/model"), reference("/comparison_context/model_or_eos")),
  reference_case_revision: rule("string", context("/comparison_context/case_revision"), reference("/comparison_context/case_revision")),
  execution_revision: rule("string", execution("/repository_identity/revision"), recorded("/provenance/detonex_commit")),
  provenance_record_identity: rule("string", execution("/helper_identity/provenance_record_id"), endpoint("provenance_record", "/record_id"), ["PROVENANCE_REVISION_ATTESTATION"]),
  execution_reference_association: rule("association", recorded("$output"), reference("$output"), ["ASSOCIATION_ATTESTATION"], false),
  recorded_output_execution_association: rule("integrity", execution("/result_identity"), recorded("$output"), [identity], false),
  qualification_evidence: rule("coverage", recorded("$output"), reference("$output"), [identity], false),
});
const blocked = { INVALID_BINDING: "BLOCKED_INVALID_BINDING", MISSING_EVIDENCE: "BLOCKED_MISSING_EVIDENCE",
  UNRESOLVED: "BLOCKED_UNRESOLVED", RESOLVED_DIFFERENT: "BLOCKED_MISMATCH" };
const messages = {
  INVALID_BINDING: "An artifact, selector, value type, or evidence binding is invalid.",
  MISSING_EVIDENCE: "Required applicable JSON attestation evidence is missing.",
  UNRESOLVED: "An authored or authoritative source dimension remains unresolved.",
  RESOLVED_DIFFERENT: "Authorized exact representations differ.",
};
function freeze(value) {
  if (value && typeof value === "object") { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
}
// Only trusted, depth-bounded JSON reaches this comparison. Array order matters;
// object key insertion order does not. No serialization or scientific normalization.
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const ak = Object.keys(a), bk = Object.keys(b);
  return ak.length === bk.length && ak.every(k => Object.hasOwn(b, k) && same(a[k], b[k]));
}
function projection(q) {
  const sorted = q.artifacts.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { qualification_schema_version: q.schema_version, profile: q.profile, declaration: q.declaration,
    assessment_pair: q.assessment_pair, dimensions: q.dimensions,
    source_inventory: sorted.filter(a => a.role !== "qualification_evidence").map(({ id, role, sha256, format, schema_version }) => ({ id, role, sha256, format, schema_version })),
    evidence_inventory_descriptors: sorted.filter(a => a.role === "qualification_evidence").map(({ id, role, format, schema_version }) => ({ id, role, format, schema_version })),
  };
}
const sameRef = (a, b) => a?.artifact_id === b?.artifact_id && a?.selector === b?.selector;
// Placeholder detection only: never changes a value used in exact equality.
const unknown = v => v === null || (typeof v === "string" && (/^\s*$/.test(v) || /^\s*(?:unknown|unresolved|not known|n\/a|not_applicable|null)\s*$/i.test(v)));
class BindingFailure extends Error {}
const requireBinding = condition => { if (!condition) throw new BindingFailure(); };

export function evaluateScientificQualification(load) {
  // Authenticate before reading ANY caller-owned property (including accessors).
  // Empty IDs cannot exist in a valid inventory; only a genuine load gets this code.
  try { select(load, "", null); }
  catch (error) { if (error.code !== "POINTER_NOT_FOUND") throw error; }
  const q = load.qualification, pair = q.assessment_pair;
  if (!validateScientificQualification(q).valid || q.profile !== QUALIFICATION_PROFILE || q.schema_version !== QUALIFICATION_SCHEMA_VERSION) {
    throw new Error("QUALIFICATION_CONTRACT_INVALID");
  }
  const inventory = new Map(load.artifacts.map(a => [a.id, a]));
  const projected = projection(q);
  const artifact = (id, role) => { const a = inventory.get(id); requireBinding(a && (!role || a.role === role)); return a; };
  const resolve = ref => { try { return select(load, ref.artifact_id, ref.selector); } catch { throw new BindingFailure(); } };
  const binding = (ref, role) => {
    const a = artifact(ref.artifact_id, role);
    requireBinding(ref.sha256 === a.sha256);
    return resolve({ artifact_id: ref.artifact_id, selector: ref.selector ?? null });
  };
  const outputRef = side => side === "subject" ? pair.recorded_output : pair.reference_output;
  let pairValid = true;
  try {
    for (const side of sides) {
      const ref = outputRef(side), prefix = side === "subject" ? "detonex_outputs" : "reference_outputs";
      artifact(ref.artifact_id, side === "subject" ? "recorded_output" : "reference_case");
      requireBinding(new RegExp("^/" + prefix + "/(?:0|[1-9][0-9]*)(?![\\s\\S])").test(ref.selector));
      const value = resolve(ref); requireBinding(value !== null && typeof value === "object" && !Array.isArray(value));
    }
  } catch { pairValid = false; }

  // Validate all evidence dependencies once. Kahn's algorithm rejects cycles and
  // their dependents without recursive graph traversal or coverage self-proof.
  const evidence = new Map(), dependencies = new Map(), badEvidence = new Set();
  for (const a of load.artifacts.filter(a => a.role === "qualification_evidence" && a.format === "json")) {
    const e = a.snapshot; evidence.set(a.id, e); dependencies.set(a.id, new Set());
    try {
      requireBinding(validateScientificQualificationEvidence(e).valid && e.evidence_id === a.id && same(e.qualification_identity, projected));
      const refs = [e.target, ...e.sources, ...(e.claim.kind === "evidence_coverage" ? e.claim.entries.flatMap(entry => entry.evidence_refs) : [])];
      for (const ref of refs) {
        binding(ref);
        const target = artifact(ref.artifact_id);
        if (target.role === "qualification_evidence" && target.format === "json") dependencies.get(a.id).add(target.id);
      }
    } catch { badEvidence.add(a.id); }
  }
  const remaining = new Map([...dependencies].map(([id, deps]) => [id, deps.size]));
  const reverse = new Map();
  for (const [id, deps] of dependencies) for (const dep of deps) {
    if (!reverse.has(dep)) reverse.set(dep, []);
    reverse.get(dep).push(id);
  }
  const queue = [...remaining].filter(([, n]) => n === 0).map(([id]) => id);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const parent of reverse.get(id) ?? []) {
      if (badEvidence.has(id)) badEvidence.add(parent);
      remaining.set(parent, remaining.get(parent) - 1);
      if (remaining.get(parent) === 0) queue.push(parent);
    }
  }
  for (const [id, n] of remaining) if (n !== 0) badEvidence.add(id);

  function expectedRef(policy, side, actual) {
    const owner = policy[side];
    if (!owner) return null;
    const ids = { execution_record: pair.execution_record_artifact_id, recorded_output: pair.recorded_output.artifact_id,
      reference_case: pair.reference_case_artifact_id, comparison_context: pair.comparison_context_artifact_id };
    const id = ids[owner.role] ?? actual.artifact_id;
    artifact(id, owner.role);
    const selected = owner.role === "recorded_output" ? pair.recorded_output : pair.reference_output;
    return { artifact_id: id, selector: owner.selector.replace("$output", selected.selector) };
  }
  // Phase 1: inspect every local binding; retain the complete applicable claim
  // set even when a different reference fails. Authored order confers no priority.
  function assess(dimension, side) {
    const assessment = q.dimensions[dimension][side], policy = SCIENTIFIC_QUALIFICATION_POLICY[dimension];
    const claimSet = new Map();
    let value, invalidBinding = !pairValid;
    try {
      if (assessment.status === "RESOLVED") {
        artifact(assessment.value_ref.artifact_id);
        value = resolve(assessment.value_ref);
        const expected = expectedRef(policy, side, assessment.value_ref);
        // An authored RESOLVED selector with no authorized owner is invalid, not
        // a new evidence path. Honest UNRESOLVED declarations remain unresolved.
        requireBinding(expected && sameRef(assessment.value_ref, expected));
      }
    } catch { invalidBinding = true; }
    for (const ref of assessment.evidence_refs) {
      try {
        const a = artifact(ref.artifact_id, "qualification_evidence");
        resolve(ref);
        if (a.format !== "json") continue; // Opaque bytes cannot supply a claim.
        const e = evidence.get(a.id);
        requireBinding(!badEvidence.has(a.id) && e && e.dimension === dimension && e.side === side &&
          (ref.selector === null || ref.selector === "/claim") && policy.claims.includes(e.claim_type));
        let target = assessment.value_ref;
        if (e.claim_type === "NOT_APPLICABLE_ATTESTATION" || ["association", "coverage"].includes(policy.kind)) target = outputRef(side);
        if (assessment.status === "UNRESOLVED" && (e.claim_type === "PROVENANCE_REVISION_ATTESTATION" || (e.claim_type === identity && e.claim.kind === "source_field_identity"))) {
          target = expectedRef(policy, side, e.target);
        }
        requireBinding(target && sameRef(e.target, target));
        if (e.claim_type === identity) requireBinding(e.claim.kind === (policy.kind === "coverage" ? "evidence_coverage" : "source_field_identity"));
        if (assessment.status === "NOT_APPLICABLE") requireBinding(policy.not_applicable && e.claim_type === "NOT_APPLICABLE_ATTESTATION");
        else requireBinding(e.claim_type !== "NOT_APPLICABLE_ATTESTATION");
        // /claim and whole-artifact refs identify the same validated envelope.
        claimSet.set(e.evidence_id, e);
      } catch { invalidBinding = true; }
    }
    const claims = [...claimSet.values()].sort((a, b) => a.evidence_id < b.evidence_id ? -1 : a.evidence_id > b.evidence_id ? 1 : 0);
    if (invalidBinding) return { status: "INVALID_BINDING", claims };
    try {
      if (assessment.status === "UNRESOLVED") return { status: "UNRESOLVED", claims };
      if (assessment.status !== "NOT_APPLICABLE" && !unknown(value)) {
        if (policy.kind === "string") requireBinding(typeof value === "string");
        else if (policy.kind === "number") requireBinding(typeof value === "number" && Number.isFinite(value));
        else requireBinding(value !== null && typeof value === "object" && !Array.isArray(value));
      }
      if (!claims.length) return { status: "MISSING_EVIDENCE", claims };
      if (assessment.status === "NOT_APPLICABLE") return { status: "JUSTIFIED_NOT_APPLICABLE", claims };
      if (unknown(value)) return { status: "UNRESOLVED", claims };
      return { status: "RESOLVED_EQUAL", value, claims };
    } catch { return { status: "INVALID_BINDING", claims }; }
  }
  const assessed = Object.fromEntries(QUALIFICATION_DIMENSIONS.map(d => [d, Object.fromEntries(sides.map(s => [s, assess(d, s)]))]));
  const executionRecord = () => resolve({ artifact_id: pair.execution_record_artifact_id, selector: null });
  function checkProvenance(claim) {
    const e = binding(claim.execution_record, "execution_record"), p = binding(claim.provenance_record, "provenance_record");
    const h = e.helper_identity;
    requireBinding(claim.execution_record.artifact_id === pair.execution_record_artifact_id &&
      claim.execution_revision === e.repository_identity.revision && claim.provenance_record_id === h.provenance_record_id &&
      p.record_id === h.provenance_record_id && claim.implementation_module === h.implementation_module &&
      claim.implementation_symbol === h.implementation_symbol && claim.branch_used === h.branch_used &&
      claim.model === h.model && p.implementation.coefficient_model === h.model &&
      p.implementation.file === claim.implementation_file &&
      p.helper_selection.some(helper => helper.file === claim.implementation_file && helper.symbol === h.implementation_symbol));
    return p;
  }
  function checkRecorded(rawId) {
    const e = executionRecord(), r = resolve({ artifact_id: pair.recorded_output.artifact_id, selector: null });
    const raw = artifact(rawId, "raw_execution_input"), input = resolve({ artifact_id: rawId, selector: null });
    const out = resolve(pair.recorded_output);
    requireBinding(raw.sha256 === e.input_identity.sha256 && raw.sha256 === r.provenance.input_hash &&
      input.species === e.input_identity.species && Object.is(input.temperature_K, e.input_identity.temperature_K) &&
      e.repository_identity.revision === r.provenance.detonex_commit &&
      e.execution_metadata.executed_at === r.provenance.recorded_at &&
      out.property === e.result_identity.property && out.unit === e.result_identity.unit &&
      typeof out.value === "number" && Number.isFinite(out.value) && Object.is(out.value, e.result_identity.value));
    // The loader's existing execution validator verified the result's binary64
    // digest. Object.is transfers that exact finite result identity, including -0.
  }
  function checkAssociation(claim) {
    for (const [role, ref] of Object.entries(claim.bindings)) binding(ref, role);
    requireBinding(claim.execution_revision === executionRecord().repository_identity.revision);
    checkRecorded(claim.bindings.raw_execution_input.artifact_id);
    const p = binding(claim.bindings.provenance_record, "provenance_record"), e = executionRecord();
    requireBinding(p.record_id === e.helper_identity.provenance_record_id && p.implementation.coefficient_model === e.helper_identity.model);
    const c = binding(claim.bindings.comparison_context, "comparison_context");
    requireBinding(c.conditions.initial_temperature.unit === "K" && Object.is(c.conditions.initial_temperature.value, e.input_identity.temperature_K));
    // Context association is attested, never inferred from this consistency check.
  }

  // Phase 2: cross-artifact/claim integrity, using the complete canonical sets.
  // Check special claims even on unresolved declarations: malformed bindings must
  // not disappear behind an unresolved status or the other side's missing evidence.
  for (const dimension of QUALIFICATION_DIMENSIONS) for (const side of sides) {
    const entry = assessed[dimension][side];
    for (const e of entry.claims) {
      try {
        if (e.claim_type === "ASSOCIATION_ATTESTATION") checkAssociation(e.claim);
        if (e.claim_type === "PROVENANCE_REVISION_ATTESTATION") checkProvenance(e.claim);
      } catch { entry.status = "INVALID_BINDING"; }
    }
  }
  const associations = sides.flatMap(s => assessed.execution_reference_association[s].claims);
  const provenances = sides.flatMap(s => assessed.provenance_record_identity[s].claims);
  if (associations.some(a => provenances.some(p => !same(a.claim.bindings.provenance_record, p.claim.provenance_record)))) {
    for (const dimension of ["execution_reference_association", "provenance_record_identity"]) {
      for (const side of sides) assessed[dimension][side].status = "INVALID_BINDING";
    }
  }
  for (const dimension of ["execution_reference_association", "provenance_record_identity", "recorded_output_execution_association"]) {
    const a = assessed[dimension].subject, b = assessed[dimension].reference;
    // Preserve the existing policy: bilateral integrity finalizes only when
    // both authored sides have resolved, applicable evidence.
    if (a.status !== "RESOLVED_EQUAL" || b.status !== "RESOLVED_EQUAL") continue;
    try {
      if (dimension === "recorded_output_execution_association") {
        const raw = load.artifacts.filter(x => x.role === "raw_execution_input" && x.sha256 === executionRecord().input_identity.sha256);
        requireBinding(raw.length === 1); checkRecorded(raw[0].id);
      } else {
        requireBinding([...a.claims, ...b.claims].every(e => same(e.claim, a.claims[0].claim)));
      }
    } catch { a.status = "INVALID_BINDING"; b.status = "INVALID_BINDING"; }
  }
  function evaluateDimension(dimension) {
    const policy = SCIENTIFIC_QUALIFICATION_POLICY[dimension], a = assessed[dimension].subject, b = assessed[dimension].reference;
    // Within a dimension, malformed references take precedence over absent facts.
    for (const status of ["INVALID_BINDING", "MISSING_EVIDENCE", "UNRESOLVED"]) if (a.status === status || b.status === status) return status;
    if (a.status === "JUSTIFIED_NOT_APPLICABLE" || b.status === "JUSTIFIED_NOT_APPLICABLE") {
      return a.status === b.status ? "JUSTIFIED_NOT_APPLICABLE" : "UNRESOLVED";
    }
    try {
      if (["association", "coverage"].includes(policy.kind)) {
        return "RESOLVED_EQUAL";
      }
      if (policy.kind === "integrity") {
        return "RESOLVED_EQUAL";
      }
      if (dimension === "initial_pressure" || dimension === "reference_case_revision") {
        const association = assessed.execution_reference_association;
        if (association.subject.status === "INVALID_BINDING" || association.reference.status === "INVALID_BINDING") return "INVALID_BINDING";
        if (association.subject.status !== "RESOLVED_EQUAL" || association.reference.status !== "RESOLVED_EQUAL") return "MISSING_EVIDENCE";
        requireBinding([...association.subject.claims, ...association.reference.claims].every(e => same(e.claim, association.subject.claims[0].claim)));
      }
      if (dimension === "temperature" || dimension === "initial_pressure") {
        const unitPath = dimension === "temperature" ? "/conditions/initial_temperature/unit" : "/conditions/initial_pressure/unit";
        const au = dimension === "temperature" ? "K" : resolve({ artifact_id: pair.comparison_context_artifact_id, selector: unitPath });
        const bu = resolve({ artifact_id: pair.reference_case_artifact_id, selector: unitPath });
        if (unknown(au) || unknown(bu)) return "UNRESOLVED";
        requireBinding(typeof au === "string" && typeof bu === "string");
        if (au !== bu) return "RESOLVED_DIFFERENT";
      }
      if (!policy.exact) return "UNRESOLVED";
      return Object.is(a.value, b.value) ? "RESOLVED_EQUAL" : "RESOLVED_DIFFERENT";
    } catch { return "INVALID_BINDING"; }
  }
  // Phase 3: finalize every non-coverage outcome after cross-artifact checks.
  const dimension_results = {};
  for (const dimension of QUALIFICATION_DIMENSIONS) {
    if (dimension !== "qualification_evidence") dimension_results[dimension] = { status: evaluateDimension(dimension) };
  }
  // Phase 4: coverage sees FINAL binding outcomes, not preliminary side states.
  // Ordinary unresolved scientific facts do not invalidate coverage bookkeeping.
  for (const side of sides) {
    const coverage = assessed.qualification_evidence[side];
    for (const e of coverage.claims) {
      if (e.claim.entries.some(entry => dimension_results[entry.dimension].status === "INVALID_BINDING")) coverage.status = "INVALID_BINDING";
    }
  }
  dimension_results.qualification_evidence = { status: evaluateDimension("qualification_evidence") };
  // Phase 5: summarize finalized outcomes in the unchanged contract order.
  const diagnostics = [];
  let blocking_dimension = null, status = "READY_FOR_STRICT_GATE";
  for (const dimension of QUALIFICATION_DIMENSIONS) {
    const outcome = dimension_results[dimension].status;
    if (Object.hasOwn(blocked, outcome)) {
      diagnostics.push({ dimension, code: outcome, message: messages[outcome] });
      if (blocking_dimension === null) { blocking_dimension = dimension; status = blocked[outcome]; }
    }
  }
  const result = { schema_version: QUALIFICATION_RESULT_SCHEMA_VERSION, qualification_schema_version: q.schema_version,
    profile: q.profile, qualification_sha256: load.qualification_sha256, status, blocking_dimension, dimension_results, diagnostics,
    evaluator_version: SCIENTIFIC_QUALIFICATION_EVALUATOR_VERSION };
  if (!validateScientificQualificationResult(result).valid) throw new Error("QUALIFICATION_RESULT_INVALID");
  return freeze(result);
}
