import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, createServer, type InlineConfig, type Rolldown, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { JSX_DEV_RUNTIME, JSX_SOURCE_MODULE } from "../src/jsx-source.js";
import { USAGES_GLOBAL } from "../src/protocol.js";
import rastro from "../src/vite.js";
import { get, traceUrl, withProp } from "./support/http.js";

const FIXTURE = fileURLToPath(new URL("./fixtures/app", import.meta.url));

// Uma cópia por execução, porque um dos testes edita o projeto.
function copyFixture(): string {
    const root = mkdtempSync(path.join(tmpdir(), "rastro-vite-"));
    cpSync(FIXTURE, root, { recursive: true });
    return root;
}

// O JSX clássico não importa o React, que não está instalado no projeto de exemplo.
function config(root: string): InlineConfig {
    return { root, configFile: false, logLevel: "silent", plugins: [rastro()], oxc: { jsx: { runtime: "classic" } } };
}

describe("no dev server do Vite", () => {
    const root = copyFixture();
    let server: ViteDevServer;

    beforeAll(async () => {
        server = await createServer({ ...config(root), server: { host: "127.0.0.1", port: 0, ws: false } });
        await server.listen();
    });
    afterAll(() => server.close());

    const http = (): Server => server.httpServer as Server;
    const render = (body: unknown): string => JSON.stringify(body);

    test("cada elemento HTML do JSX leva a posição no código", async () => {
        const result = await server.transformRequest("/src/Preco.tsx");

        expect(result?.code).toContain(`"data-rastro-source": "src/Preco.tsx:4:12"`);
    });

    test("o endpoint devolve o rastro da posição marcada", async () => {
        const reply = await get(http(), traceUrl("src/Preco.tsx", 4, 12));

        expect(reply.status).toBe(200);
        expect(render(reply.body)).toContain(`"kind":"function","name":"formatarPreco()"`);
    });

    test("o rastro acompanha a edição de um arquivo importado", async () => {
        await get(http(), traceUrl("src/Preco.tsx", 4, 12));
        const helper = path.join(root, "src", "preco.ts");
        writeFileSync(helper, readFileSync(helper, "utf8").replace("valor.toFixed(2)", "arredondar(valor)")
            + "\nfunction arredondar(valor: number): string {\n    return valor.toFixed(2);\n}\n");
        server.watcher.emit("change", helper);

        await vi.waitFor(async () => {
            expect(render((await get(http(), traceUrl("src/Preco.tsx", 4, 12))).body)).toContain(`"name":"arredondar()"`);
        });
    });
});

describe("o JSX de desenvolvimento do React no dev server", () => {
    const root = copyFixture();
    let server: ViteDevServer;

    beforeAll(async () => {
        // O runtime automático, o do plugin do React: o JSX vira chamadas ao `jsxDEV`, com a posição de cada elemento.
        const automatic = { ...config(root), oxc: { jsx: { runtime: "automatic", development: true } } } as const;
        server = await createServer({ ...automatic, server: { host: "127.0.0.1", port: 0, ws: false } });
        await server.listen();
    });
    afterAll(() => server.close());

    const container = () => server.environments.client.pluginContainer;

    test("a posição que o compilador passa ao React leva à prop no código original", async () => {
        const compiled = (await server.transformRequest("/src/Vitrine.tsx"))?.code ?? "";
        const [, line = "", column = ""] = /jsxDEV\(Etiqueta, [\s\S]*?lineNumber: (\d+),\s*columnNumber: (\d+)/.exec(compiled) ?? [];

        const reply = await get(server.httpServer as Server, withProp(traceUrl("src/Vitrine.tsx", Number(line), Number(column)), "texto"));

        expect(reply.body).toMatchObject({ kind: "traced", origins: [{ kind: "expression", name: `"Oferta"`, location: { line: 2, column: 57 } }] });
    });

    test("o código do app recebe o runtime do Rastro no lugar do runtime do React", async () => {
        const resolved = await container().resolveId(JSX_DEV_RUNTIME, path.join(root, "src", "Preco.tsx"));

        expect(resolved?.id).toBe(JSX_SOURCE_MODULE);
    });

    test("o runtime do Rastro importa o do React, e não a si mesmo", async () => {
        const resolved = await container().resolveId(JSX_DEV_RUNTIME, JSX_SOURCE_MODULE);

        expect(resolved?.id).not.toBe(JSX_SOURCE_MODULE);
    });

    test("o runtime do Rastro guarda, pelas props de cada componente, a posição em que o pai o criou", async () => {
        const loaded = await container().load(JSX_SOURCE_MODULE);
        const code = typeof loaded === "object" && loaded !== null ? loaded.code : loaded;

        expect(code).toContain(`import * as runtime from "${JSX_DEV_RUNTIME}"`);
        expect(code).toContain(USAGES_GLOBAL);
    });
});

describe("no build de produção", () => {
    test("o JSX não leva a posição no código", async () => {
        const root = copyFixture();
        const output = await build({
            ...config(root),
            build: { write: false, lib: { entry: path.join(root, "src", "Preco.tsx"), formats: ["es"] } },
        }) as Rolldown.RolldownOutput[];

        const code = output.flatMap((bundle) => bundle.output).map((chunk) => ("code" in chunk ? chunk.code : "")).join("");
        expect(code).toContain("preco");
        expect(code).not.toContain("data-rastro-source");
    });
});
