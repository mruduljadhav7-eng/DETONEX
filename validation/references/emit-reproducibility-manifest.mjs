import {
  validateReproducibilityManifest,
} from "./validate-reproducibility-manifest.mjs";

export function emitReproducibilityManifest(
  manifest,
  {
    stdout = (text) => process.stdout.write(text),
    stderr = (text) => process.stderr.write(text),
  } = {},
) {
  const validation = validateReproducibilityManifest(manifest);

  if (!validation.valid) {
    stderr("Generated reproducibility manifest failed validation:\n");
    for (const error of validation.errors) {
      stderr(`${error}\n`);
    }
    return 1;
  }

  stdout(`${JSON.stringify(manifest, null, 2)}\n`);
  return 0;
}
