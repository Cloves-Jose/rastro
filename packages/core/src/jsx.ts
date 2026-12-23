import { Node, SyntaxKind, type JsxExpression, type SourceFile } from "ts-morph";
import { isFunctionNode } from "./function-node.js";

/** As expressões `{...}` que produzem o que está no ponto clicado, e o componente em volta delas. */
export type JsxLookup =
    | { readonly kind: "found"; readonly expressions: readonly JsxExpression[]; readonly component?: Node }
    | { readonly kind: "no-expression" };

const NO_EXPRESSION: JsxLookup = { kind: "no-expression" };

/**
 * O clique cai numa expressão ou num elemento, o que estiver mais perto. Num elemento, valem as expressões
 * filhas diretas, que são o texto que ele mostra; sem elas, as dos atributos, como em `<Preco valor={total} />`.
 */
export function findJsxExpressions(sourceFile: SourceFile, offset: number): JsxLookup {
    const nearest = nearestJsxTarget(sourceFile.getDescendantAtPos(offset));
    if (nearest === undefined) return NO_EXPRESSION;
    const expressions = Node.isJsxExpression(nearest) ? [nearest] : elementExpressions(nearest);
    if (expressions.length === 0) return NO_EXPRESSION;
    return withComponent(expressions, outermostFunction(nearest));
}

function isJsxTarget(node: Node): boolean {
    return Node.isJsxExpression(node) || Node.isJsxElement(node) || Node.isJsxSelfClosingElement(node);
}

function nearestJsxTarget(clicked: Node | undefined): Node | undefined {
    if (clicked === undefined || isJsxTarget(clicked)) return clicked;
    return clicked.getFirstAncestor(isJsxTarget);
}

function elementExpressions(element: Node): readonly JsxExpression[] {
    const children = Node.isJsxElement(element) ? element.getJsxChildren().filter(Node.isJsxExpression) : [];
    if (children.length > 0) return children;
    return element.getDescendantsOfKind(SyntaxKind.JsxAttribute).flatMap(attributeExpression(element));
}

function attributeExpression(element: Node): (attribute: Node) => readonly JsxExpression[] {
    return (attribute) => {
        const initializer = attribute.getFirstChildByKind(SyntaxKind.JsxExpression);
        const owner = attribute.getFirstAncestor((ancestor) => Node.isJsxElement(ancestor) || Node.isJsxSelfClosingElement(ancestor));
        return initializer !== undefined && owner === element ? [initializer] : [];
    };
}

function outermostFunction(node: Node): Node | undefined {
    return node.getAncestors().filter(isFunctionNode).at(-1);
}

function withComponent(expressions: readonly JsxExpression[], component: Node | undefined): JsxLookup {
    if (component === undefined) return { kind: "found", expressions };
    return { kind: "found", expressions, component };
}
