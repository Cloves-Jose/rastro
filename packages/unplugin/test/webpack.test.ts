import { readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpack, { type Configuration } from "webpack";
import WebpackDevServer, { type Configuration as DevServerOptions } from "webpack-dev-server";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { USAGES_GLOBAL } from "../src/protocol.js";
import rastro from "../src/webpack.js";
import { copyFixture } from "./support/fixture.js";
import { get, traceUrl, withProp } from "./support/http.js";

// O projeto de exemplo é copiado para fora do repositório: o webpack procura o React e o loader aqui.
const NODE_MODULES = fileURLToPath(new URL("../../../node_modules", import.meta.url));

type Mode = "development" | "production";

// Como um app com o swc-loader: o runtime automático, com a posição de cada elemento só em desenvolvimento.
function config(root: string, mode: Mode): Configuration {
    const react = { runtime: "automatic", development: mode === "development" };
    return {
        mode,
        context: root,
        entry: { preco: "./src/Preco.tsx", vitrine: "./src/Vitrine.tsx", estilo: "./src/estilo.css" },
        output: { path: path.join(root, "dist") },
        devtool: false,
        // `.ts` antes de `.tsx`, como no Vite: num disco que não diferencia maiúsculas, `./preco` acharia o `Preco.tsx`.
        resolve: { extensions: [".ts", ".tsx", ".js"], modules: ["node_modules", NODE_MODULES] },
        resolveLoader: { modules: [NODE_MODULES] },
        // O CSS que o próprio webpack lê, sem loader: o Rastro não pode tocar nos módulos que não são dele.
        experiments: { css: true },
        module: { rules: [{ test: /\.tsx?$/, use: { loader: "swc-loader", options: { jsc: { parser: { syntax: "typescript", tsx: true }, transform: { react } } } } }] },
        plugins: [rastro()],
    };
}

// Um middleware do próprio app, que o Rastro precisa manter ao acrescentar o dele.
const OWN_ROUTE = "/proprio";

const DEV_SERVER: DevServerOptions = {
    host: "127.0.0.1", port: "auto", hot: false, liveReload: false, client: false,
    setupMiddlewares: (middlewares) => [...middlewares, { path: OWN_ROUTE, middleware: (_request: IncomingMessage, response: ServerResponse) => response.end("ok") }],
};

describe("no dev server do webpack", () => {
    const root = copyFixture();
    let server: WebpackDevServer;

    beforeAll(async () => {
        const compiler = webpack({ ...config(root, "development"), devServer: DEV_SERVER });
        // Como o `webpack serve`: as opções do dev server são lidas depois que os plugins foram aplicados.
        server = new WebpackDevServer(compiler.options.devServer as DevServerOptions, compiler);
        await server.start();
    });
    afterAll(() => server.stop());

    const http = (): Server => server.server as Server;
    const bundle = async (name: string): Promise<string> => (await get(http(), `/${name}.js`)).body as string;
    const render = (body: unknown): string => JSON.stringify(body);

    test("cada elemento HTML do JSX leva a posição no código", async () => {
        expect(await bundle("preco")).toContain(`"data-rastro-source": "src/Preco.tsx:4:12"`);
    });

    test("o endpoint devolve o rastro da posição marcada", async () => {
        const reply = await get(http(), traceUrl("src/Preco.tsx", 4, 12));

        expect(reply.status).toBe(200);
        expect(render(reply.body)).toContain(`"kind":"function","name":"formatarPreco()"`);
    });

    test("a posição que o compilador passa ao React, com o caminho como o webpack o dá, leva à prop", async () => {
        const [, line = "", column = ""] = /jsxDEV\)?\(Etiqueta, [\s\S]*?lineNumber: (\d+),\s*columnNumber: (\d+)/.exec(await bundle("vitrine")) ?? [];
        const file = path.join(root, "src", "Vitrine.tsx");

        const reply = await get(http(), withProp(traceUrl(file, Number(line), Number(column)), "texto"));

        expect(reply.body).toMatchObject({ kind: "traced", origins: [{ kind: "expression", name: `"Oferta"`, location: { line: 2, column: 57 } }] });
    });

    test("o código do app recebe o runtime do Rastro no lugar do runtime do React", async () => {
        expect(await bundle("vitrine")).toContain(USAGES_GLOBAL);
    });

    test("o CSS que o webpack lê sozinho continua sendo lido como CSS", async () => {
        expect((await get(http(), "/estilo.css")).body).toContain("color: green");
    });

    test("o middleware que o app já tinha continua no dev server", async () => {
        expect((await get(http(), OWN_ROUTE)).body).toBe("ok");
    });

    test("o rastro acompanha a edição de um arquivo importado", async () => {
        await get(http(), traceUrl("src/Preco.tsx", 4, 12));
        const helper = path.join(root, "src", "preco.ts");
        writeFileSync(helper, readFileSync(helper, "utf8").replace("valor.toFixed(2)", "arredondar(valor)")
            + "\nfunction arredondar(valor: number): string {\n    return valor.toFixed(2);\n}\n");

        await vi.waitFor(async () => {
            expect(render((await get(http(), traceUrl("src/Preco.tsx", 4, 12))).body)).toContain(`"name":"arredondar()"`);
        });
    });
});

describe("no build de produção do webpack", () => {
    test("o JSX não leva a posição no código nem o runtime do Rastro", async () => {
        const root = copyFixture();
        await new Promise<void>((resolve, reject) => {
            webpack(config(root, "production")).run((error, stats) => (error ?? stats?.hasErrors() ? reject(error ?? new Error(stats?.toString())) : resolve()));
        });

        const code = readFileSync(path.join(root, "dist", "preco.js"), "utf8") + readFileSync(path.join(root, "dist", "vitrine.js"), "utf8");
        expect(code).toContain("preco");
        expect(code).not.toContain("data-rastro-source");
        expect(code).not.toContain(USAGES_GLOBAL);
    });
});
