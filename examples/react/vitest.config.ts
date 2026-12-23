import { defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Importa o plugin pelo código-fonte, sem precisar do build dele.
const conditions = ["@rastro/source", ...defaultServerConditions];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: {
    name: "example-react",
    include: ["test/**/*.test.ts"],
  },
});
