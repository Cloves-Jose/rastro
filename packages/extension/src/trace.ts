import type { OriginNode } from "@rastro/core";
import { isLocalHostname, parseSource, type TraceResponse } from "@rastro/unplugin/protocol";
import type { Selection } from "./selection.js";
import { traceUrl } from "./urls.js";

/** Por que a barra não mostra um rastro. */
export type Problem =
    | "no-source"
    | "not-local"
    | "unreachable"
    | "forbidden"
    | "invalid-request"
    | "file-not-found"
    | "position-outside-file"
    | "no-expression";

export type PaneState =
    | { readonly kind: "loading" }
    | { readonly kind: "traced"; readonly origin: string; readonly ancestor: boolean; readonly origins: readonly OriginNode[] }
    | { readonly kind: "problem"; readonly problem: Problem };

export type Fetch = (url: string) => Promise<Response>;

export async function traceSelection(selection: Selection | undefined, fetch: Fetch): Promise<PaneState> {
    const location = parseSource(selection?.source ?? "");
    if (selection === undefined || location === undefined) return problem("no-source");
    // Fora de localhost o endpoint recusaria; nem pergunta, para não vazar a posição a outro servidor.
    if (!isLocalOrigin(selection.origin)) return problem("not-local");
    const response = await request(fetch, traceUrl(selection.origin, location));
    if (response === undefined) return problem("unreachable");
    if (response.kind !== "traced") return problem(response.kind);
    return { kind: "traced", origin: selection.origin, ancestor: selection.ancestor, origins: response.origins };
}

function problem(kind: Problem): PaneState {
    return { kind: "problem", problem: kind };
}

function isLocalOrigin(origin: string): boolean {
    return URL.canParse(origin) && isLocalHostname(new URL(origin).hostname);
}

// Um servidor sem o plugin responde outra coisa, como o index.html do app: vale como sem resposta.
async function request(fetch: Fetch, url: string): Promise<TraceResponse | undefined> {
    try {
        const body: unknown = await (await fetch(url)).json();
        return typeof body === "object" && body !== null && "kind" in body ? (body as TraceResponse) : undefined;
    } catch {
        return undefined;
    }
}
