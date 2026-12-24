import type { Node } from "ts-morph";
import { MAX_DEPTH } from "./limits.js";
import { locate } from "./location.js";
import type { OriginCut, OriginKind, OriginNode } from "./origin.js";
import type { PropertyPath } from "./property-path.js";

export type ExpressionTracer = (node: Node, context: TraceContext) => readonly OriginNode[];
export type PathTracer = (node: Node, path: PropertyPath, context: TraceContext) => readonly OriginNode[];

export interface TraceContext {
    readonly root: string;
    /** A função mais externa em volta do JSX clicado: os parâmetros dela são as props. */
    readonly component?: Node;
    /** Os nós já abertos neste ramo, para cortar recursões. */
    readonly path: ReadonlySet<Node>;
    // Injetado para os módulos de identificadores e chamadas não importarem o de expressões, o que formaria um ciclo.
    readonly traceExpression: ExpressionTracer;
    readonly tracePath: PathTracer;
}

/** O que se sabe de um nó antes de expandir os filhos dele. */
export interface OriginSeed {
    readonly kind: OriginKind;
    readonly name: string;
    readonly node: Node;
}

export function expandOrigin(
    seed: OriginSeed,
    context: TraceContext,
    childrenOf: (inner: TraceContext) => readonly OriginNode[],
): OriginNode {
    const base = { kind: seed.kind, name: seed.name, location: locate(seed.node, context.root) };
    const cut = cutAt(context, seed.node);
    if (cut !== "open") return { ...base, cut, children: [] };
    return { ...base, children: childrenOf(descend(context, seed.node)) };
}

export function leafOrigin(seed: OriginSeed, context: TraceContext): OriginNode {
    return { kind: seed.kind, name: seed.name, location: locate(seed.node, context.root), children: [] };
}

function cutAt(context: TraceContext, node: Node): OriginCut | "open" {
    if (context.path.has(node)) return "cycle";
    if (context.path.size >= MAX_DEPTH) return "depth";
    return "open";
}

function descend(context: TraceContext, node: Node): TraceContext {
    return { ...context, path: new Set([...context.path, node]) };
}
