import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import rastro from "@rastro/unplugin/vite";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { traceSelection } from "../src/trace.js";

const ROOT = fileURLToPath(new URL("./fixtures/app", import.meta.url));

// A barra e o plugin de verdade, sem o Chrome: a seleção é a que o script leria na página.
describe("a barra com o dev server do Vite", () => {
    let server: ViteDevServer;
    let origin: string;

    beforeAll(async () => {
        server = await createServer({
            root: ROOT,
            configFile: false,
            logLevel: "silent",
            plugins: [rastro()],
            server: { host: "127.0.0.1", port: 0, ws: false },
        });
        await server.listen();
        const address = server.httpServer?.address() as AddressInfo;
        origin = `http://127.0.0.1:${address.port}`;
    });
    afterAll(() => server.close());

    test("mostra o rastro do elemento que o plugin marcou", async () => {
        const state = await traceSelection({ origin, source: "src/Preco.tsx:4:12", ancestor: false, usages: [] }, fetch);

        expect(state.kind === "traced" && state.origins.map((node) => [node.name, node.children.map((child) => child.name)])).toEqual([
            ["{formatarPreco(10)}", ["formatarPreco()"]],
        ]);
    });

    test("o editor é aberto pelo middleware que o Vite já tem", async () => {
        const response = await fetch(`${origin}/__open-in-editor`);

        expect(await response.text()).toContain(`required query param "file" is missing`);
    });
});
