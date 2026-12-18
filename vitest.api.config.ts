import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * API integration tests (`npm run test:api`). They call the real backend over HTTP, so they run in
 * a plain Node environment (no jsdom, no mocks) and are kept out of the unit-test run (`vitest.config.ts`
 * only picks up src/**). Settings are read from the shell or .env — see docs/qa/README.md.
 */
export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "node",
    include: ["tests/api/**/*.api.test.ts"],
    env: loadEnv(mode, process.cwd(), ""),
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // One file at a time: tests share a signed-in account and create/delete its data.
    fileParallelism: false,
    reporters: ["default", "json"],
    outputFile: { json: "qa-results/api-results.json" },
  },
}));
