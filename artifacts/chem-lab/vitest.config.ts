import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    // Generous timeout: under concurrent workflow load in this environment,
    // some tests (e.g. jsPDF/autoTable-heavy PDF export tests) have been
    // observed to marginally exceed the 5s default and fail with
    // "Test timed out in 5000ms" even though the underlying assertions pass
    // once given time to run. 20s keeps tests robust to load spikes without
    // masking genuine hangs.
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
});
