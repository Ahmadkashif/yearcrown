import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@config": resolve("product.config.ts"), "@": resolve("src") } },
  test: { include: ["tests/unit/**/*.test.ts", "tests/api/**/*.test.ts"], setupFiles: ["tests/setup.ts"], maxWorkers: 2, testTimeout: 20_000 },
});
