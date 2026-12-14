import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "tests/unit/**/*.test.ts",
      "tests/integration/**/*.test.ts",
      "tests/sicherheit/**/*.test.ts",
      "tests/sperren/**/*.test.ts",
    ],
    exclude: ["tests/e2e/**", "node_modules/**", ".stryker-tmp/**"],
  },
});
