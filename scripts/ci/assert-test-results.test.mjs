import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { REQUIRED_FILES, assertReportFile, assertTestResults } from "./assert-test-results.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = fileURLToPath(new URL("./assert-test-results.mjs", import.meta.url));

function validReport() {
  return {
    success: true,
    numTotalTests: 2, numPassedTests: 2, numFailedTests: 0,
    numPendingTests: 0, numTodoTests: 0,
    numTotalTestSuites: 2, numPassedTestSuites: 2,
    numFailedTestSuites: 0, numPendingTestSuites: 0,
    testResults: REQUIRED_FILES.map((file) => ({
      name: resolve(root, file), status: "passed", message: "",
      assertionResults: [{ status: "passed", failureMessages: [] }],
    })),
  };
}

test("accepts both required files with passing assertions", () => {
  assert.deepEqual(assertTestResults(validReport()), { files: 2, tests: 2 });
});

test("accepts multiple assertions, describe suites, and either file order", () => {
  const report = validReport();
  report.testResults.reverse();
  report.testResults[0].assertionResults.push({ status: "passed", failureMessages: [] });
  report.numTotalTests = report.numPassedTests = 3;
  report.numTotalTestSuites = report.numPassedTestSuites = 5;
  assert.deepEqual(assertTestResults(report), { files: 2, tests: 3 });
});

test("normalizes path separators", () => {
  const report = validReport();
  report.testResults.forEach((file) => { file.name = file.name.replaceAll("\\", "/"); });
  assert.doesNotThrow(() => assertTestResults(report));
});

const invalidCases = [
  ["unsuccessful run", (r) => { r.success = false; }],
  ["missing success", (r) => { delete r.success; }],
  ["missing required file", (r) => { r.testResults.pop(); }],
  ["duplicate file", (r) => { r.testResults[1] = r.testResults[0]; }],
  ["unexpected file", (r) => { r.testResults[0].name = resolve(root, "other.test.ts"); }],
  ["extra file", (r) => { r.testResults.push(r.testResults[0]); }],
  ["empty required file", (r) => { r.testResults[0].assertionResults = []; }],
  ["no file results", (r) => { r.testResults = []; }],
  ["malformed file list", (r) => { r.testResults = {}; }],
  ["malformed file", (r) => { r.testResults[0] = null; }],
  ["failed file", (r) => { r.testResults[0].status = "failed"; }],
  ["file error message", (r) => { r.testResults[0].message = "import failed"; }],
  ["missing assertions", (r) => { delete r.testResults[0].assertionResults; }],
  ["malformed assertion", (r) => { r.testResults[0].assertionResults[0] = null; }],
  ["failure details", (r) => { r.testResults[0].assertionResults[0].failureMessages = ["error"]; }],
  ["missing failure details", (r) => { delete r.testResults[0].assertionResults[0].failureMessages; }],
  ["zero executed tests", (r) => { r.numTotalTests = r.numPassedTests = 0; }],
  ["inconsistent assertion count", (r) => { r.numTotalTests = r.numPassedTests = 3; }],
  ["inconsistent passed count", (r) => { r.numPassedTests = 1; }],
  ["too few suites", (r) => { r.numTotalTestSuites = r.numPassedTestSuites = 1; }],
  ["inconsistent passed suites", (r) => { r.numPassedTestSuites = 1; }],
  ["runtime error", (r) => { r.numRuntimeErrorTestSuites = 1; }],
  ["unhandled error count", (r) => { r.numUnhandledErrors = 1; }],
  ["unhandled error details", (r) => { r.unhandledErrors = ["error"]; }],
  ["interrupted run", (r) => { r.wasInterrupted = true; }],
];

for (const status of ["failed", "pending", "skipped", "todo", "disabled", "unknown"]) {
  invalidCases.push([`assertion status ${status}`, (r) => {
    r.testResults[0].assertionResults[0].status = status;
  }]);
}
for (const key of ["numFailedTests", "numPendingTests", "numTodoTests",
  "numFailedTestSuites", "numPendingTestSuites"]) {
  invalidCases.push([`nonzero ${key}`, (r) => { r[key] = 1; }]);
}
for (const value of [undefined, null, "2", -1, 1.5, Number.NaN]) {
  invalidCases.push([`invalid summary count ${String(value)}`, (r) => { r.numTotalTests = value; }]);
}
for (const [name, mutate] of invalidCases) {
  test(`rejects ${name}`, () => {
    const report = validReport();
    mutate(report);
    assert.throws(() => assertTestResults(report));
  });
}
for (const value of [null, [], "report", 42]) {
  test(`rejects non-object report ${JSON.stringify(value)}`, () => {
    assert.throws(() => assertTestResults(value));
  });
}

test("file reader and CLI reject missing, empty, malformed and invalid reports", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "detonex-batch01-"));
  const reportPath = join(directory, "report.json");
  t.after(() => {
    unlinkSync(reportPath);
    rmdirSync(directory);
  });
  assert.throws(() => assertReportFile(reportPath));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  assert.equal(run().status, 1);
  assert.equal(run(reportPath).status, 1);
  for (const content of ["", " \n", "{broken", "null", "{}", JSON.stringify({ ...validReport(), success: false })]) {
    writeFileSync(reportPath, content);
    assert.throws(() => assertReportFile(reportPath));
    const result = run(reportPath);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Batch 01 report rejected/);
  }
  writeFileSync(reportPath, JSON.stringify(validReport()));
  assert.deepEqual(assertReportFile(reportPath), { files: 2, tests: 2 });
  const result = run(reportPath);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /2 required files, 2 passed tests/);
});
