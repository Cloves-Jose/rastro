import type { IncomingMessage, ServerResponse } from "node:http";
import type { SourceLocation, TraceResult } from "@rastro/core";
import { relativeToRoot } from "./paths.js";
import { isLocalHostname, positiveInteger, TRACE_PATH, type InvalidReason, type TraceResponse } from "./protocol.js";

/** Quem faz o rastro: o endpoint não sabe como nem quando o analisador é criado. */
export interface Tracer {
    readonly root: () => string;
    readonly trace: (position: SourceLocation) => TraceResult;
}

export type TraceQuery =
    | { readonly kind: "position"; readonly position: SourceLocation }
    | { readonly kind: "invalid-request"; readonly reason: InvalidReason };

/** Quem fez o pedido: o endereço do outro lado da conexão e o cabeçalho `Host`. */
export interface Peer {
    readonly remoteAddress: string | undefined;
    readonly host: string | undefined;
}

export type Middleware = (request: IncomingMessage, response: ServerResponse, next: () => void) => void;

const STATUS_OK = 200;
const STATUS_BAD_REQUEST = 400;
const STATUS_FORBIDDEN = 403;

const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function createTraceMiddleware(tracer: Tracer): Middleware {
    return (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        if (url.pathname !== TRACE_PATH) return next();
        sendJson(response, answer(request, url, tracer));
    };
}

interface Answer {
    readonly status: number;
    readonly body: TraceResponse;
}

function answer(request: IncomingMessage, url: URL, tracer: Tracer): Answer {
    const peer = { remoteAddress: request.socket.remoteAddress, host: request.headers.host };
    if (!isLocalRequest(peer)) return { status: STATUS_FORBIDDEN, body: { kind: "forbidden" } };
    const query = parseTraceQuery(url.searchParams, tracer.root());
    if (query.kind === "invalid-request") return { status: STATUS_BAD_REQUEST, body: query };
    return { status: STATUS_OK, body: tracer.trace(query.position) };
}

/**
 * O endpoint expõe o mapa do código-fonte, então só responde à própria máquina. O `Host` também é
 * conferido: sem isso, uma página de fora poderia ler a resposta com DNS rebinding.
 */
export function isLocalRequest(peer: Peer): boolean {
    return LOOPBACK_ADDRESSES.has(peer.remoteAddress ?? "") && isLocalHostname(hostnameOf(peer.host));
}

function hostnameOf(host: string | undefined): string {
    const url = `http://${host ?? ""}`;
    return URL.canParse(url) ? new URL(url).hostname : "";
}

export function parseTraceQuery(params: URLSearchParams, root: string): TraceQuery {
    const file = params.get("file") ?? "";
    if (file === "") return invalid("missing-file");
    const line = positiveInteger(params.get("line"));
    if (line === undefined) return invalid("invalid-line");
    const column = positiveInteger(params.get("column"));
    if (column === undefined) return invalid("invalid-column");
    const relative = relativeToRoot(root, file);
    if (relative === undefined) return invalid("file-outside-root");
    return { kind: "position", position: { file: relative, line, column } };
}

function invalid(reason: InvalidReason): TraceQuery {
    return { kind: "invalid-request", reason };
}

function sendJson(response: ServerResponse, answer: Answer): void {
    response.statusCode = answer.status;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.end(JSON.stringify(answer.body));
}
