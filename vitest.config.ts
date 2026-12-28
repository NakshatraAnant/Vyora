import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    // Component tests opt in to jsdom with a `@vitest-environment jsdom` docblock.
    environment: "node",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Migrates and seeds PostgreSQL once; each file then loads its own private copy.
    globalSetup: ["./src/test/global-db.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Each worker can hold an in-process PostgreSQL, so keep the number modest.
    maxWorkers: 3,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
