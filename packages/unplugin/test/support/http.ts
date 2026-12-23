import { request } from "node:http";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

export interface Reply {
    readonly status: number;
    readonly body: unknown;
}

/** Um GET com o `Host` escolhido: o `fetch` não deixa trocar esse cabeçalho. */
export function get(server: Server, target: string, host = "localhost"): Promise<Reply> {
    const { port } = server.address() as AddressInfo;
    return new Promise((resolve, reject) => {
        const outgoing = request({ host: "127.0.0.1", port, path: target, headers: { host } }, (incoming) => {
            const chunks: Buffer[] = [];
            incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
            incoming.on("end", () => resolve({ status: incoming.statusCode ?? 0, body: parse(Buffer.concat(chunks).toString()) }));
        });
        outgoing.on("error", reject);
        outgoing.end();
    });
}

function parse(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

export function traceUrl(file: string, line: number, column: number): string {
    return `/__rastro/trace?${new URLSearchParams({ file, line: String(line), column: String(column) }).toString()}`;
}

/** O mesmo pedido, pelo valor que o elemento na posição passa a uma prop. */
export function withProp(url: string, prop: string): string {
    return `${url}&prop=${encodeURIComponent(prop)}`;
}
