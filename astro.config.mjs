import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://apiata.de",
  output: "static",
  build: {
    inlineStylesheets: "never",
  },
});
