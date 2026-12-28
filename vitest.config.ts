import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    css: true,
    // API and browser tests call the real backend: `npm run test:api` and `npm run test:e2e`.
    exclude: [...configDefaults.exclude, "tests/api/**", "tests/e2e/**"],
  },
});
