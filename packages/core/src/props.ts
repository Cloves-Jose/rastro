import { Node, type PropertyAccessExpression } from "ts-morph";
import { leafOrigin, type TraceContext } from "./context.js";
import { resolveDeclaration } from "./declaration.js";
import type { OriginNode } from "./origin.js";

// Uma prop leva o nome que o pai usa no atributo: é por ele que o rastro continua no pai, em runtime.

/** Um parâmetro do componente em volta do JSX clicado, inteiro (`props`) ou desestruturado (`{ valor }`). */
export function isComponentParameter(parameter: Node, context: TraceContext): boolean {
    return parameter.getParent() === context.component;
}

/** Em `{ valor: v }`, a prop é `valor`. */
export function propOrigin(declaration: Node, context: TraceContext): OriginNode {
    return leafOrigin({ kind: "prop", name: propName(declaration), node: declaration }, context);
}

/** `props.valor`, com `props` inteiro: a prop é `valor`; `undefined` quando o objeto não é o parâmetro do componente. */
export function propOfAccess(access: PropertyAccessExpression, context: TraceContext): OriginNode | undefined {
    const object = access.getExpression();
    if (!Node.isIdentifier(object)) return undefined;
    const declaration = resolveDeclaration(object);
    if (declaration.kind !== "project" || !Node.isParameterDeclaration(declaration.node)) return undefined;
    if (!isComponentParameter(declaration.node, context)) return undefined;
    return leafOrigin({ kind: "prop", name: access.getName(), node: declaration.node }, context);
}

function propName(declaration: Node): string {
    if (Node.isBindingElement(declaration)) return declaration.getPropertyNameNode()?.getText() ?? declaration.getName();
    if (Node.isParameterDeclaration(declaration)) return declaration.getName();
    return declaration.getText();
}
