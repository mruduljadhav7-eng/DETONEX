---
name: orval codegen needs dom.iterable lib
description: Bumping orval can regenerate client code that calls Headers.entries(), which fails to typecheck unless the consuming package's tsconfig lib includes dom.iterable alongside dom.
---

Newer orval-generated fetch wrappers call `Headers.entries()` / spread a `Headers` instance. This only typechecks if the package's `tsconfig.json` `lib` array includes `"dom.iterable"` in addition to `"dom"`. Most packages in this repo already had both; one generated-client package (`lib/api-client-react`) had only `["dom", "es2022"]` and broke on the next orval bump with `TS2339: Property 'entries' does not exist on type 'Headers'`.

**Why:** easy to miss because the error surfaces in generated code, which looks like it shouldn't be hand-edited — the real fix is the tsconfig `lib` setting, not the generated file.

**How to apply:** after bumping orval or regenerating API clients, run a full typecheck; if a `Headers`/DOM-iterable-shaped error appears in generated output, check that package's `tsconfig.json` includes `dom.iterable` (compare against sibling packages that already have it working).
