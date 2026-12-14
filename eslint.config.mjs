import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const tsConfigs = tseslint.configs.recommended.map((config) => ({
  ...config,
  files: ["src/**/*.ts", "tests/**/*.ts", "*.ts"],
}));

export default [
  {
    ignores: [
      "dist/**",
      ".astro/**",
      "node_modules/**",
      "reports/**",
      "playwright-report/**",
      "test-results/**",
      ".stryker-tmp/**",
      "src/**/*.astro",
    ],
  },
  {
    ...js.configs.recommended,
    files: ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.mjs", "*.mjs", "*.ts"],
  },
  ...tsConfigs,
  {
    files: ["scripts/**/*.mjs", "*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-console": "off",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/**/*.ts"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-console": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    files: ["tests/**/*.ts", "*.ts"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
];
