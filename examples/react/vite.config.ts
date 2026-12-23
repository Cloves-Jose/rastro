import rastro from "@rastro/unplugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Tudo o que um app precisa para usar o Rastro: o plugin, ao lado do plugin do framework.
export default defineConfig({
  plugins: [rastro(), react()],
});
