import { Node, SyntaxKind, type CallExpression, type Identifier, type PropertyAccessExpression } from "ts-morph";
import { traceCall } from "./call.js";
import type { TraceContext } from "./context.js";
import { dedupe } from "./dedupe.js";
import { traceIdentifier } from "./identifier.js";
import type { OriginNode } from "./origin.js";
import { propOfAccess } from "./props.js";

type Tracer = (node: Node, context: TraceContext) => readonly OriginNode[];

/** As origens de uma expressão qualquer: cada nome e cada chamada dentro dela. */
export function traceExpression(node: Node, context: TraceContext): readonly OriginNode[] {
    if (Node.isTypeNode(node)) return [];
    const tracer = tracers[node.getKind()] ?? traceChildren;
    return dedupe(tracer(node, context));
}

const none: Tracer = () => [];

// Só os filhos que carregam valor: o nome de uma propriedade, a tag do JSX ou a chave de um objeto não têm origem.
const tracers: Partial<Record<SyntaxKind, Tracer>> = {
    [SyntaxKind.Identifier]: (node, context) => traceIdentifier(node as Identifier, context),
    [SyntaxKind.CallExpression]: (node, context) => traceCall(node as CallExpression, context),
    [SyntaxKind.PropertyAccessExpression]: (node, context) => tracePropertyAccess(node as PropertyAccessExpression, context),
    [SyntaxKind.JsxOpeningElement]: (node, context) => traceAttributes(node, context),
    [SyntaxKind.JsxSelfClosingElement]: (node, context) => traceAttributes(node, context),
    [SyntaxKind.JsxClosingElement]: none,
    [SyntaxKind.JsxAttribute]: (node, context) => traceInitializer(node, context),
    [SyntaxKind.PropertyAssignment]: (node, context) => traceInitializer(node, context),
    [SyntaxKind.VariableDeclaration]: (node, context) => traceInitializer(node, context),
    [SyntaxKind.Parameter]: none,
    // Um método num objeto literal é comportamento, não valor: só entra no rastro quando é chamado.
    [SyntaxKind.MethodDeclaration]: none,
    [SyntaxKind.GetAccessor]: none,
    [SyntaxKind.SetAccessor]: none,
};

function traceChildren(node: Node, context: TraceContext): readonly OriginNode[] {
    return node.forEachChildAsArray().flatMap((child) => traceExpression(child, context));
}

function traceFirstChild(node: Node, context: TraceContext): readonly OriginNode[] {
    const [first] = node.forEachChildAsArray();
    if (first === undefined) return [];
    return traceExpression(first, context);
}

/** `pedido.total` vem de `pedido`; `props.valor`, com `props` inteiro, é a prop `valor`. */
function tracePropertyAccess(access: PropertyAccessExpression, context: TraceContext): readonly OriginNode[] {
    const prop = propOfAccess(access, context);
    if (prop === undefined) return traceFirstChild(access, context);
    return [prop];
}

function traceAttributes(node: Node, context: TraceContext): readonly OriginNode[] {
    const attributes = node.getFirstChildByKind(SyntaxKind.JsxAttributes);
    if (attributes === undefined) return [];
    return traceExpression(attributes, context);
}

function traceInitializer(node: Node, context: TraceContext): readonly OriginNode[] {
    const initializer = (node as Node & { getInitializer?: () => Node | undefined }).getInitializer?.();
    if (initializer === undefined) return [];
    return traceExpression(initializer, context);
}
