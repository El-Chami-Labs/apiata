export default {
  packageManager: "npm",
  testRunner: "vitest",
  vitest: {
    configFile: "vitest.config.ts",
  },
  mutate: ["src/gemeinsam/sicherheit.ts", "src/gemeinsam/validierung.ts"],
  thresholds: {
    high: 90,
    low: 80,
    break: 80,
  },
  reporters: ["clear-text", "json"],
  jsonReporter: {
    fileName: "reports/mutation/mutation.json",
  },
  tempDirName: ".stryker-tmp",
  cleanTempDir: true,
  ignoreStatic: true,
};
