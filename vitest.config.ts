import { defineConfig } from "vitest/config";

// Cada pacote com testes, assim como o exemplo, tem o seu vitest.config.ts; daqui, o npm test roda todos.
export default defineConfig({
  test: {
    projects: ["packages/core", "packages/unplugin", "packages/extension", "examples/react"],
  },
});
