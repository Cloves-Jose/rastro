import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import type { OriginNode, SourceLocation, TraceResult } from "@rastro/core";
import { createServer } from "vite";
import webpack from "webpack";
import WebpackDevServer, { type Configuration as DevServerOptions } from "webpack-dev-server";
import viteConfig from "../../vite.config.js";
import webpackConfig from "../../webpack.config.js";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** Um dev server da loja, com a configuração dela, numa porta livre. */
export interface DevServer {
    readonly origin: string;
    /** O código que o dev server manda ao navegador com o arquivo. */
    readonly codeOf: (file: string) => Promise<string>;
    readonly close: () => Promise<void>;
}

export interface Bundler {
    readonly name: string;
    readonly start: () => Promise<DevServer>;
}

export const VITE: Bundler = { name: "Vite", start: startVite };
export const WEBPACK: Bundler = { name: "webpack", start: startWebpack };

async function startVite(): Promise<DevServer> {
    const server = await createServer({
        ...viteConfig,
        root: ROOT,
        configFile: false,
        logLevel: "silent",
        server: { host: "127.0.0.1", port: 0, ws: false },
    });
    await server.listen();
    const origin = originOf(server.httpServer?.address());
    return { origin, codeOf: (file) => textOf(new URL(file, `${origin}/`)), close: () => server.close() };
}

// Sem o eval do source map, para que o código saia como texto, e sem o cliente do HMR, que os testes não usam.
async function startWebpack(): Promise<DevServer> {
    const devServer: DevServerOptions = { ...webpackConfig.devServer, host: "127.0.0.1", port: "auto", hot: false, liveReload: false, client: false };
    const compiler = webpack({ ...webpackConfig, devtool: false, stats: "none", infrastructureLogging: { level: "error" }, devServer });
    // Como o `webpack serve`: as opções do dev server são lidas depois que os plugins foram aplicados.
    const server = new WebpackDevServer(compiler.options.devServer as DevServerOptions, compiler);
    await server.start();
    const origin = originOf(server.server?.address());
    // Um bundle só, com todos os arquivos da loja.
    return { origin, codeOf: () => textOf(new URL("main.js", `${origin}/`)), close: () => server.stop() };
}

function originOf(address: string | AddressInfo | null | undefined): string {
    return `http://127.0.0.1:${(address as AddressInfo).port}`;
}

async function textOf(url: URL): Promise<string> {
    return (await fetch(url)).text();
}

/** A posição da primeira ocorrência de um trecho no arquivo, como o plugin a escreveria no atributo. */
export function positionOf(file: string, snippet: string): SourceLocation {
    const text = readFileSync(new URL(file, new URL("../../", import.meta.url)), "utf8").replaceAll("\r\n", "\n");
    const offset = text.indexOf(snippet);
    if (offset < 0) throw new Error(`"${snippet}" não está em ${file}`);
    const before = text.slice(0, offset).split("\n");
    return { file, line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
}

/** O rastro em texto, um nó por linha, como nos testes do núcleo. */
export function render(result: TraceResult): string {
    if (result.kind !== "traced") return result.kind;
    return result.origins.flatMap((origin) => renderNode(origin, 0)).join("\n");
}

function renderNode(origin: OriginNode, depth: number): readonly string[] {
    const line = `${"  ".repeat(depth)}${origin.kind} ${origin.name}${where(origin)}`;
    return [line, ...origin.children.flatMap((child) => renderNode(child, depth + 1))];
}

function where(origin: OriginNode): string {
    if (origin.module !== undefined) return ` (${origin.module})`;
    if (origin.location === undefined) return "";
    return ` @${origin.location.file}:${origin.location.line}`;
}

export function lines(...expected: readonly string[]): string {
    return expected.join("\n");
}
