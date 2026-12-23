import type { OriginNode, SourceLocation } from "@rastro/core";
import { isLocalHostname, parseSource, type TraceResponse } from "@rastro/unplugin/protocol";
import type { Selection } from "./selection.js";
import { propUrl, traceUrl } from "./urls.js";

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
    const origins = await withParents(response.origins, { origin: selection.origin, usages: selection.usages, fetch });
    return { kind: "traced", origin: selection.origin, ancestor: selection.ancestor, origins };
}

/** Para onde perguntar pelas props: o dev server e as posições dos componentes acima, a começar pelo do rastro. */
interface Parents {
    readonly origin: string;
    readonly usages: readonly SourceLocation[];
    readonly fetch: Fetch;
}

/**
 * As props de um rastro são do componente em volta do elemento: o valor de cada uma vem de onde o pai criou
 * o componente. As props que aparecem nesse rastro, por sua vez, são do pai, e o valor vem do avô.
 */
async function withParents(nodes: readonly OriginNode[], parents: Parents): Promise<readonly OriginNode[]> {
    return Promise.all(nodes.map((node) => withParent(node, parents)));
}

// Sem resposta do pai, a prop fica como o núcleo a deu: o rastro do elemento continua valendo.
async function withParent(node: OriginNode, parents: Parents): Promise<OriginNode> {
    if (node.kind !== "prop") return { ...node, children: await withParents(node.children, parents) };
    const [usage, ...above] = parents.usages;
    if (usage === undefined) return node;
    const response = await request(parents.fetch, propUrl(parents.origin, usage, node.name));
    if (response?.kind !== "traced") return node;
    return { ...node, children: await withParents(response.origins, { ...parents, usages: above }) };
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
