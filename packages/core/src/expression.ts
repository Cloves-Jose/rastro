import {
    Node,
    SyntaxKind,
    type ArrayLiteralExpression,
    type CallExpression,
    type Identifier,
    type ObjectLiteralElementLike,
    type ObjectLiteralExpression,
    type PropertyAccessExpression,
} from "ts-morph";
import { traceCall, traceCallPath } from "./call.js";
import type { TraceContext } from "./context.js";
import { dedupe } from "./dedupe.js";
import { traceIdentifier, traceIdentifierPath } from "./identifier.js";
import type { OriginNode } from "./origin.js";
import { isPropertyRead, propertyKey, WHOLE_VALUE, type PropertyPath, type PropertyRead } from "./property-path.js";
import { propOfAccess } from "./props.js";

type Tracer = (node: Node, context: TraceContext) => readonly OriginNode[];
type ReadTracer = (node: Node, path: PropertyRead, context: TraceContext) => readonly OriginNode[];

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
    [SyntaxKind.PropertyAccessExpression]: (node, context) => traceAccessPath(node as PropertyAccessExpression, WHOLE_VALUE, context),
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

/** `pedido.total` é a propriedade `total` de `pedido`; `props.valor`, com `props` inteiro, é a prop `valor`. */
function traceAccessPath(access: PropertyAccessExpression, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    const prop = propOfAccess(access, context);
    if (prop === undefined) return tracePath(access.getExpression(), [access.getName(), ...path], context);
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

/**
 * Só a parte do valor de uma expressão que `path` lê, como `total` em `useCarrinho().total`.
 * Quando o caminho se perde, como numa propriedade que vem de um spread, traz o valor inteiro: nunca perde uma origem.
 */
export function tracePath(node: Node, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    if (!isPropertyRead(path)) return traceExpression(node, context);
    const tracer = readTracers[node.getKind()] ?? traceWhole;
    return dedupe(tracer(node, path, context));
}

const traceWhole: ReadTracer = (node, _path, context) => traceExpression(node, context);

const traceWrapped: ReadTracer = (node, path, context) =>
    tracePath((node as Node & { getExpression(): Node }).getExpression(), path, context);

// Só as expressões que dizem qual parte do valor o caminho lê; as demais trazem o valor inteiro.
const readTracers: Partial<Record<SyntaxKind, ReadTracer>> = {
    [SyntaxKind.Identifier]: (node, path, context) => traceIdentifierPath(node as Identifier, path, context),
    [SyntaxKind.PropertyAccessExpression]: (node, path, context) => traceAccessPath(node as PropertyAccessExpression, path, context),
    [SyntaxKind.CallExpression]: (node, path, context) => traceCallPath(node as CallExpression, path, context),
    [SyntaxKind.ObjectLiteralExpression]: (node, path, context) => traceObjectPath(node as ObjectLiteralExpression, path, context),
    [SyntaxKind.ArrayLiteralExpression]: (node, path, context) => traceArrayPath(node as ArrayLiteralExpression, path, context),
    [SyntaxKind.ParenthesizedExpression]: traceWrapped,
    [SyntaxKind.AsExpression]: traceWrapped,
    [SyntaxKind.SatisfiesExpression]: traceWrapped,
    [SyntaxKind.NonNullExpression]: traceWrapped,
};

function traceObjectPath(object: ObjectLiteralExpression, [key, ...rest]: PropertyRead, context: TraceContext): readonly OriginNode[] {
    const value = propertyValue(object, key);
    if (value === undefined) return traceExpression(object, context);
    return tracePath(value, rest, context);
}

/** O valor escrito para a chave; `undefined` quando ela falta, quando um spread depois dela pode trocá-la ou num método. */
function propertyValue(object: ObjectLiteralExpression, key: string): Node | undefined {
    const properties = object.getProperties();
    const index = properties.findLastIndex((property) => keyOf(property) === key);
    if (index < 0 || properties.slice(index + 1).some(Node.isSpreadAssignment)) return undefined;
    return valueOf(properties[index]);
}

function keyOf(property: ObjectLiteralElementLike): string | undefined {
    if (Node.isSpreadAssignment(property)) return undefined;
    return propertyKey(property.getNameNode());
}

function valueOf(property: ObjectLiteralElementLike | undefined): Node | undefined {
    if (Node.isPropertyAssignment(property)) return property.getInitializer();
    if (Node.isShorthandPropertyAssignment(property)) return property.getNameNode();
    return undefined;
}

function traceArrayPath(array: ArrayLiteralExpression, [key, ...rest]: PropertyRead, context: TraceContext): readonly OriginNode[] {
    const element = elementAt(array, Number(key));
    if (element === undefined) return traceExpression(array, context);
    return tracePath(element, rest, context);
}

/** O elemento escrito no índice; `undefined` quando um spread antes dele muda as posições. */
function elementAt(array: ArrayLiteralExpression, index: number): Node | undefined {
    if (!Number.isInteger(index)) return undefined;
    const elements = array.getElements();
    const element = elements[index];
    if (elements.slice(0, index).some(Node.isSpreadElement) || Node.isSpreadElement(element)) return undefined;
    if (Node.isOmittedExpression(element)) return undefined;
    return element;
}
