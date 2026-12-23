import { defaultClientConditions } from "vite";
import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "__MSG_extensionName__",
    description: "__MSG_extensionDescription__",
    default_locale: "en",
    // Sem porta, o padrão vale para todas: é por aqui que a extensão chega ao endpoint do dev server.
    host_permissions: ["http://localhost/*", "http://127.0.0.1/*"],
  },
  // Importa os outros pacotes do monorepo pelo código-fonte, sem precisar do build deles.
  vite: () => ({ resolve: { conditions: ["@rastro/source", ...defaultClientConditions] } }),
});
