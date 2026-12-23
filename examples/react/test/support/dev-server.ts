import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import type { OriginNode, SourceLocation, TraceResult } from "@rastro/core";
import { createServer, type ViteDevServer } from "vite";
import config from "../../vite.config.js";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** O dev server do exemplo, com a configuração dele, numa porta livre. */
export async function startDevServer(): Promise<{ readonly server: ViteDevServer; readonly origin: string }> {
    const server = await createServer({
        ...config,
        root: ROOT,
        configFile: false,
        logLevel: "silent",
        server: { host: "127.0.0.1", port: 0, ws: false },
    });
    await server.listen();
    const address = server.httpServer?.address() as AddressInfo;
    return { server, origin: `http://127.0.0.1:${address.port}` };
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
