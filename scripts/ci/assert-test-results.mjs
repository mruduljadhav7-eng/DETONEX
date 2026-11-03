import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REQUIRED_FILES = Object.freeze([
  "artifacts/api-server/src/lib/normalise.test.ts",
  "artifacts/api-server/src/design-response-contract.test.ts",
  "artifacts/api-server/src/lib/design-request.test.ts",
  "artifacts/api-server/src/routes/ballistics-design-request.test.ts",
  "artifacts/api-server/src/lib/integration-batch.test.ts",
  "artifacts/api-server/src/lib/integration-image.test.ts",
  "artifacts/api-server/src/routes/chemicals-custom-return.test.ts",
  "artifacts/api-server/src/lib/auth-db-audit.test.ts",
  "artifacts/api-server/src/routes/reactions-request-contract.test.ts",
  "artifacts/api-server/src/routes/reactions-persistence-contract.test.ts",
]);

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const normalizePath = (value) => value.replaceAll("\\", "/");

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function assertTestResults(report, root = repositoryRoot) {
  requireCondition(isObject(report), "Report must be a JSON object");
  requireCondition(report.success === true, "Report must declare success: true");

  const counts = [
    "numTotalTests", "numPassedTests", "numFailedTests", "numPendingTests",
    "numTodoTests", "numTotalTestSuites", "numPassedTestSuites",
    "numFailedTestSuites", "numPendingTestSuites",
  ];
  for (const key of counts) {
    requireCondition(Number.isSafeInteger(report[key]) && report[key] >= 0,
      `Missing or invalid count: ${key}`);
  }
  for (const key of [
    "numFailedTests", "numPendingTests", "numTodoTests",
    "numFailedTestSuites", "numPendingTestSuites",
  ]) {
    requireCondition(report[key] === 0, `${key} must be zero`);
  }
  requireCondition(report.numTotalTests > 0, "No tests executed");
  requireCondition(report.numPassedTests === report.numTotalTests,
    "Passed and total test counts differ");
  requireCondition(report.numTotalTestSuites >= REQUIRED_FILES.length
    && report.numPassedTestSuites === report.numTotalTestSuites,
  "All required suites must execute and pass");
  for (const key of ["numRuntimeErrorTestSuites", "numUnhandledErrors"]) {
    if (key in report) requireCondition(report[key] === 0, `${key} must be zero`);
  }
  if ("wasInterrupted" in report) {
    requireCondition(report.wasInterrupted === false, "Test run was interrupted");
  }
  if ("unhandledErrors" in report) {
    requireCondition(Array.isArray(report.unhandledErrors)
      && report.unhandledErrors.length === 0, "Unhandled errors in report");
  }

  requireCondition(Array.isArray(report.testResults)
    && report.testResults.length === REQUIRED_FILES.length,
  `Report must contain exactly the ${REQUIRED_FILES.length} required test files`);
  const expected = new Set(REQUIRED_FILES.map((file) => normalizePath(resolve(root, file))));
  let assertionCount = 0;
  for (const result of report.testResults) {
    requireCondition(isObject(result) && typeof result.name === "string",
      "Invalid test-file result");
    const name = normalizePath(result.name);
    requireCondition(expected.delete(name), `Unexpected or duplicate test file: ${name}`);
    requireCondition(result.status === "passed", `Test file did not pass: ${name}`);
    requireCondition(result.message === "", `Test file contains an error message: ${name}`);
    requireCondition(Array.isArray(result.assertionResults)
      && result.assertionResults.length > 0, `No tests executed in: ${name}`);
    for (const assertion of result.assertionResults) {
      requireCondition(isObject(assertion) && assertion.status === "passed",
        `Non-passing or skipped test in: ${name}`);
      requireCondition(Array.isArray(assertion.failureMessages)
        && assertion.failureMessages.length === 0, `Failure details in: ${name}`);
      assertionCount++;
    }
  }
  requireCondition(expected.size === 0, "A required test file did not execute");
  requireCondition(assertionCount === report.numTotalTests,
    "Assertion results do not match the summary test count");
  return { files: REQUIRED_FILES.length, tests: assertionCount };
}

export function assertReportFile(reportPath, root = repositoryRoot) {
  const content = readFileSync(reportPath, "utf8");
  requireCondition(content.trim().length > 0, "Report is empty");
  return assertTestResults(JSON.parse(content), root);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    requireCondition(process.argv.length === 3, "Usage: node assert-test-results.mjs <report.json>");
    const result = assertReportFile(process.argv[2]);
    console.log(`API baseline: ${result.files} required files, ${result.tests} passed tests, zero failures or skips.`);
  } catch (error) {
    console.error(`API baseline report rejected: ${error.message}`);
    process.exitCode = 1;
  }
}
