// Local byte/contract verification only. No qualification evaluator or gate.
import fs from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { validateScientificQualification } from "./validate-scientific-qualification.mjs";
import { validateScientificQualificationEvidence } from "./validate-scientific-qualification-evidence.mjs";
import { validateBenignN2ExecutionRecord } from "./validate-benign-n2-execution-record.mjs";
import { validateRecordedOutput } from "./validate-recorded-output.mjs";
import { validateReferenceCase } from "./validate-reference-case.mjs";
import { validateDetonexComparisonContext } from "./validate-detonex-comparison-context.mjs";
import { validateBenchmarkCatalogue } from "./validate-benchmark-catalogue.mjs";

export const MAX_QUALIFICATION_FILE_BYTES = 16 * 1024 * 1024;
export const MAX_QUALIFICATION_JSON_DEPTH = 64;
const verifiedLoads = new WeakMap();
const hash = (bytes) => "sha256:" + createHash("sha256").update(bytes).digest("hex");
export class QualificationLoadError extends Error {
  constructor(code, artifactId = null) {
    super(code);
    this.name = "QualificationLoadError";
    this.code = code;
    this.artifact_id = artifactId;
  }
}
const fail = (code, id) => { throw new QualificationLoadError(code, id); };

function freeze(value) {
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) freeze(value[key]);
    Object.freeze(value);
  }
  return value;
}

// Lexical recursive-descent pass BEFORE JSON.parse: sets contain decoded keys.
// Strings are decoded individually with JSON.parse, never a duplicate-key reviver.
function parseJSON(bytes, id) {
  if (bytes.length > MAX_QUALIFICATION_FILE_BYTES) fail("JSON_TOO_LARGE", id);
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) fail("JSON_BOM_REJECTED", id);
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { fail("UTF8_INVALID", id); }
  let offset = 0;
  const whitespace = () => { while (/[\x20\t\r\n]/.test(text[offset] ?? "x")) offset++; };
  function string() {
    const start = offset++;
    while (offset < text.length) {
      const character = text[offset++];
      if (character === '"') {
        try { return JSON.parse(text.slice(start, offset)); }
        catch { fail("JSON_INVALID", id); }
      }
      if (character === "\\") offset++; // JSON.parse checks escapes/control bytes.
    }
    fail("JSON_INVALID", id);
  }
  function value(depth) {
    whitespace();
    const character = text[offset];
    if (character === "{" || character === "[") {
      if (depth >= MAX_QUALIFICATION_JSON_DEPTH) fail("JSON_TOO_DEEP", id);
      const object = character === "{", end = object ? "}" : "]", keys = new Set();
      offset++; whitespace();
      if (text[offset] === end) { offset++; return; }
      while (offset < text.length) {
        if (object) {
          if (text[offset] !== '"') fail("JSON_INVALID", id);
          const key = string();
          if (keys.has(key)) fail("JSON_DUPLICATE_KEY", id);
          keys.add(key); whitespace();
          if (text[offset++] !== ":") fail("JSON_INVALID", id);
        }
        value(depth + 1); whitespace();
        if (text[offset] === end) { offset++; return; }
        if (text[offset++] !== ",") fail("JSON_INVALID", id);
        whitespace();
      }
      fail("JSON_INVALID", id);
    }
    if (character === '"') { string(); return; }
    const token = /^(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/.exec(text.slice(offset));
    if (!token) fail("JSON_INVALID", id);
    offset += token[0].length;
  }
  value(0); whitespace();
  if (offset !== text.length) fail("JSON_INVALID", id);
  try { return JSON.parse(text); }
  catch { fail("JSON_INVALID", id); }
}

function locatorParts(locator, id) {
  // ASCII portable filenames only, forward slashes, no expansion or decoding.
  if (typeof locator !== "string" || !locator || /[^A-Za-z0-9_./-]/.test(locator)) fail("LOCATOR_INVALID", id);
  const parts = locator.split("/");
  for (const part of parts) {
    if (!part || part === "." || part === ".." || /[.]$/.test(part) ||
        /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part)) fail("LOCATOR_INVALID", id);
  }
  return parts;
}
function contained(root, candidate, id) {
  const relative = path.relative(root, candidate);
  if (!relative || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) fail("PATH_ESCAPE", id);
}
async function inspect(root, candidate, id) {
  contained(root, candidate, id);
  let current = root, stat;
  const components = path.relative(root, candidate).split(path.sep);
  for (let i = 0; i < components.length; i++) {
    current = path.join(current, components[i]);
    stat = await fs.lstat(current, { bigint: true });
    if (stat.isSymbolicLink()) fail("SYMLINK_REJECTED", id);
    if (i < components.length - 1 && !stat.isDirectory()) fail("NOT_REGULAR_FILE", id);
  }
  if (!stat.isFile()) fail("NOT_REGULAR_FILE", id);
  const canonical = await fs.realpath(candidate);
  contained(root, canonical, id);
  // Detect canonical redirection even when a platform does not flag a link.
  if (path.relative(candidate, canonical) !== "") fail("SYMLINK_REJECTED", id);
  return { canonical, stat };
}
const identity = (stat) => stat.ino !== 0n ? `${stat.dev}:${stat.ino}` : null;
const sameStat = (a, b) => ["dev", "ino", "size", "mtimeNs", "ctimeNs", "birthtimeNs"]
  .every((key) => a[key] === b[key]);

async function readOnce(root, candidate, id, seen) {
  let handle;
  try {
    const before = await inspect(root, candidate, id);
    const physical = identity(before.stat);
    const canonicalKey = process.platform === "win32" ? before.canonical.toLowerCase() : before.canonical;
    if (seen.paths.has(canonicalKey) || (physical && seen.files.has(physical))) fail("DUPLICATE_PHYSICAL_FILE", id);
    seen.paths.add(canonicalKey);
    if (physical) seen.files.add(physical);
    if (before.stat.size > BigInt(MAX_QUALIFICATION_FILE_BYTES)) fail("JSON_TOO_LARGE", id);
    handle = await fs.open(before.canonical, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const opened = await handle.stat({ bigint: true });
    if (!opened.isFile() || !sameStat(before.stat, opened)) fail("FILE_CHANGED_DURING_READ", id);
    // One bounded content read, with one extra byte to detect growth. Short reads
    // fail closed; no second read, reopen, or parse-time content access occurs.
    const buffer = Buffer.alloc(Number(opened.size) + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const after = await handle.stat({ bigint: true });
    const pathAfter = await inspect(root, candidate, id);
    if (bytesRead !== Number(opened.size) || !sameStat(opened, after) ||
        !sameStat(after, pathAfter.stat) || pathAfter.canonical !== before.canonical) fail("FILE_CHANGED_DURING_READ", id);
    return buffer.subarray(0, bytesRead);
  } catch (error) {
    if (error instanceof QualificationLoadError) throw error;
    fail("READ_FAILED", id);
  } finally {
    if (handle) {
      try { await handle.close(); }
      catch { fail("READ_FAILED", id); }
    }
  }
}

const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => typeof v === "string" && /\S/.test(v);
function rawInput(v) {
  // Exact existing record-benign-n2-entropy.py input contract; no computation.
  return object(v) && Object.keys(v).length === 2 && Object.hasOwn(v, "species") &&
    Object.hasOwn(v, "temperature_K") && v.species === "N2" &&
    typeof v.temperature_K === "number" && Number.isFinite(v.temperature_K) &&
    v.temperature_K >= 200 && v.temperature_K <= 6000;
}
function provenance(v) {
  // Narrow structural identity subset of the existing single-record registry.
  // NOT its test-only coefficient/source-history/semantic validation contract.
  return object(v) && v.record_id === "n2-nasa7-g8-02" && v.species === "N2" &&
    v.scientific_quantity_family === "single_species_standard_state_thermochemistry" &&
    object(v.implementation) && text(v.implementation.file) && text(v.implementation.symbol) &&
    v.implementation.coefficient_model === "NASA7" && Array.isArray(v.helper_selection) &&
    v.helper_selection.length > 0 && v.helper_selection.every(h => object(h) &&
      text(h.file) && text(h.symbol) && text(h.high_condition) && ["low", "high"].includes(h.at_breakpoint)) &&
    ["standard_pressure", "original_source", "known_non_equivalences"].every(k => object(v[k])) &&
    ["external_matches", "documentary_attributions", "limitations"].every(k => Array.isArray(v[k]));
}
const validators = Object.freeze({
  execution_record: validateBenignN2ExecutionRecord,
  recorded_output: validateRecordedOutput,
  reference_case: validateReferenceCase,
  comparison_context: validateDetonexComparisonContext,
  catalogue: validateBenchmarkCatalogue,
  qualification_evidence: validateScientificQualificationEvidence,
});
function dispatch(artifact, bytes) {
  const { role, format, schema_version: version, id } = artifact;
  if (!["raw_execution_input", "provenance_record", ...Object.keys(validators)].includes(role)) fail("ROLE_UNSUPPORTED", id);
  if (role === "qualification_evidence" && ["text", "pdf"].includes(format)) {
    if (version !== null) fail("VERSION_UNSUPPORTED", id);
    return null;
  }
  if (format !== "json") fail("FORMAT_UNSUPPORTED", id);
  const versions = role === "raw_execution_input" ? [null] : role === "comparison_context" ? ["1.0.0", "1.1.0"] : ["1.0.0"];
  if (!versions.includes(version)) fail("VERSION_UNSUPPORTED", id);
  const snapshot = parseJSON(bytes, id);
  if (role !== "raw_execution_input" && snapshot?.schema_version !== version) fail("VERSION_UNSUPPORTED", id);
  let valid = false;
  try {
    valid = role === "raw_execution_input" ? rawInput(snapshot) : role === "provenance_record" ? provenance(snapshot) : validators[role](snapshot).valid;
  } catch { fail("ARTIFACT_CONTRACT_INVALID", id); }
  if (!valid) fail("ARTIFACT_CONTRACT_INVALID", id);
  return freeze(snapshot);
}

// Pure resolver: not a byte-verification API. Load.resolve authenticates the
// snapshot's origin. Standalone calls check own data descriptors without getters.
export function resolveQualificationPointer(snapshot, pointer) {
  if (typeof pointer !== "string" || !pointer.startsWith("/") || /~(?![01])/.test(pointer)) fail("POINTER_INVALID");
  const tokens = pointer.slice(1).split("/").map(t => t.replace(/~[01]/g, s => s === "~0" ? "~" : "/"));
  if (tokens.some(t => ["__proto__", "prototype", "constructor"].includes(t))) fail("POINTER_INVALID");
  let value = snapshot;
  for (const token of tokens) {
    if (value === null || typeof value !== "object") fail("POINTER_NOT_FOUND");
    const prototype = Object.getPrototypeOf(value);
    if (Array.isArray(value)) {
      if (prototype !== Array.prototype || !/^(?:0|[1-9][0-9]*)$/.test(token)) fail("POINTER_INVALID");
      const index = Number(token);
      if (!Number.isSafeInteger(index) || index >= value.length) fail("POINTER_NOT_FOUND");
    } else if (prototype !== Object.prototype && prototype !== null) fail("POINTER_INVALID");
    if (!Object.hasOwn(value, token)) fail("POINTER_NOT_FOUND");
    const descriptor = Object.getOwnPropertyDescriptor(value, token);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) fail("POINTER_INVALID");
    value = descriptor.value;
    if (value === undefined) fail("POINTER_NOT_FOUND");
  }
  return value;
}

export function resolveVerifiedQualificationArtifact(load, artifactId, selector) {
  const inventory = verifiedLoads.get(load);
  if (!inventory) fail("VERIFIED_LOAD_REQUIRED");
  const artifact = inventory.get(artifactId);
  if (!artifact) fail("POINTER_NOT_FOUND");
  if (selector === null) return artifact.format === "json" ? artifact.snapshot : artifact;
  if (artifact.format !== "json") fail("POINTER_INVALID", artifactId);
  return resolveQualificationPointer(artifact.snapshot, selector);
}

// Absolute local sidecar paths make the API independent of process.cwd().
// No arbitrary parsed-object production entry point; contracts originate in bytes.
function absoluteLocalPath(value) {
  if (typeof value !== "string" || !path.isAbsolute(value) ||
      /[\x00-\x1f]/.test(value) || /^(?:\\\\|\/\/)/.test(value) ||
      (process.platform === "win32" && !/^[A-Za-z]:[\\/]/.test(value)) ||
      path.relative(path.parse(value).root, value).includes(":")) fail("LOCATOR_INVALID");
}
export async function readQualificationArtifacts(qualificationPath, { allowedRoot } = {}) {
  absoluteLocalPath(qualificationPath);
  if (allowedRoot !== undefined) absoluteLocalPath(allowedRoot);
  let root, qualificationBytes;
  const seen = { paths: new Set(), files: new Set() };
  try {
    // Inspect the full sidecar ancestry before deriving its canonical parent.
    const volumeRoot = path.parse(qualificationPath).root;
    await inspect(volumeRoot, qualificationPath, null);
    root = await fs.realpath(path.dirname(qualificationPath));
    if (allowedRoot !== undefined) {
      const allowed = await fs.realpath(allowedRoot);
      contained(allowed, path.join(root, path.basename(qualificationPath)), null);
    }
    qualificationBytes = await readOnce(root, path.join(root, path.basename(qualificationPath)), null, seen);
  } catch (error) {
    if (error instanceof QualificationLoadError) throw error;
    fail("READ_FAILED");
  }
  const qualification = parseJSON(qualificationBytes, null);
  let valid;
  try { valid = validateScientificQualification(qualification).valid; }
  catch { fail("QUALIFICATION_INVALID"); }
  if (!valid) fail("QUALIFICATION_INVALID");
  freeze(qualification);
  const inventory = new Map(), artifacts = [];
  const ordered = qualification.artifacts.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const declaration of ordered) {
    const parts = locatorParts(declaration.locator, declaration.id);
    const bytes = await readOnce(root, path.join(root, ...parts), declaration.id, seen);
    const sha256 = hash(bytes);
    if (sha256 !== declaration.sha256) fail("DIGEST_MISMATCH", declaration.id);
    const snapshot = dispatch(declaration, bytes);
    const artifact = freeze({ id: declaration.id, role: declaration.role, format: declaration.format,
      schema_version: declaration.schema_version, sha256, byte_length: bytes.length, snapshot });
    inventory.set(declaration.id, artifact);
    artifacts.push(artifact);
  }
  const load = freeze({ qualification_sha256: hash(qualificationBytes), qualification, artifacts });
  verifiedLoads.set(load, inventory);
  return load;
}
