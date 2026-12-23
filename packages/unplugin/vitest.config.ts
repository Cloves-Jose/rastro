import { defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Importa os outros pacotes do monorepo pelo código-fonte, sem precisar do build deles.
const conditions = ["@rastro/source", ...defaultServerConditions];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: {
    name: "unplugin",
    include: ["test/**/*.test.ts"],
  },
});
