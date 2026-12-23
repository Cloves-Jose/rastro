import { Node, SyntaxKind, type JsxAttributeLike, type SourceFile } from "ts-morph";
import { isFunctionNode } from "./function-node.js";

/**
 * Os trechos do JSX que produzem um valor, e o componente em volta deles. Cada trecho é uma expressão `{...}`,
 * um spread `{...props}`, um texto fixo (`rotulo="Total"`) ou um atributo sem valor (`destaque`).
 */
export type JsxLookup =
    | { readonly kind: "found"; readonly values: readonly Node[]; readonly component?: Node }
    | { readonly kind: "no-expression" };

const NO_EXPRESSION: JsxLookup = { kind: "no-expression" };

// O React entrega o que fica entre as tags como a prop `children`.
const CHILDREN_PROP = "children";

/**
 * O clique cai numa expressão ou num elemento, o que estiver mais perto. Num elemento, valem as expressões
 * filhas diretas, que são o texto que ele mostra; sem elas, as dos atributos, como em `<Preco valor={total} />`.
 */
export function findJsxExpressions(sourceFile: SourceFile, offset: number): JsxLookup {
    const nearest = nearestJsxTarget(sourceFile.getDescendantAtPos(offset));
    if (nearest === undefined) return NO_EXPRESSION;
    const expressions = Node.isJsxExpression(nearest) ? [nearest] : elementExpressions(nearest);
    return withComponent(expressions, nearest);
}

/**
 * O que um elemento, na posição em que o pai o criou, passa a uma prop: o atributo com o nome dela e os spreads
 * que vêm depois dele, porque podem substituí-lo; sem o atributo, todos os spreads.
 */
export function findPropValues(sourceFile: SourceFile, offset: number, prop: string): JsxLookup {
    const opening = sourceFile.getDescendantAtPos(offset)?.getFirstAncestor(isOpening);
    if (opening === undefined) return NO_EXPRESSION;
    const values = prop === CHILDREN_PROP ? childExpressions(opening) : attributeValues(opening.getAttributes(), prop);
    return withComponent(values, opening);
}

function isJsxTarget(node: Node): boolean {
    return Node.isJsxExpression(node) || Node.isJsxElement(node) || Node.isJsxSelfClosingElement(node);
}

function nearestJsxTarget(clicked: Node | undefined): Node | undefined {
    if (clicked === undefined || isJsxTarget(clicked)) return clicked;
    return clicked.getFirstAncestor(isJsxTarget);
}

function elementExpressions(element: Node): readonly Node[] {
    const children = Node.isJsxElement(element) ? element.getJsxChildren().filter(Node.isJsxExpression) : [];
    if (children.length > 0) return children;
    return element.getDescendantsOfKind(SyntaxKind.JsxAttribute).flatMap(attributeExpression(element));
}

function attributeExpression(element: Node): (attribute: Node) => readonly Node[] {
    return (attribute) => {
        const initializer = attribute.getFirstChildByKind(SyntaxKind.JsxExpression);
        const owner = attribute.getFirstAncestor((ancestor) => Node.isJsxElement(ancestor) || Node.isJsxSelfClosingElement(ancestor));
        return initializer !== undefined && owner === element ? [initializer] : [];
    };
}

type Opening = Node & { getAttributes(): JsxAttributeLike[] };

function isOpening(node: Node): node is Opening {
    return Node.isJsxOpeningElement(node) || Node.isJsxSelfClosingElement(node);
}

function childExpressions(opening: Opening): readonly Node[] {
    const element = opening.getParentIfKind(SyntaxKind.JsxElement);
    return element?.getJsxChildren().filter(Node.isJsxExpression) ?? [];
}

function attributeValues(attributes: readonly JsxAttributeLike[], prop: string): readonly Node[] {
    const named = attributes.findLastIndex((attribute) => Node.isJsxAttribute(attribute) && attribute.getNameNode().getText() === prop);
    const spreads = attributes.slice(named + 1).filter(Node.isJsxSpreadAttribute);
    const attribute = attributes[named];
    if (!Node.isJsxAttribute(attribute)) return spreads;
    return [attribute.getInitializer() ?? attribute, ...spreads];
}

function outermostFunction(node: Node): Node | undefined {
    return node.getAncestors().filter(isFunctionNode).at(-1);
}

function withComponent(values: readonly Node[], target: Node): JsxLookup {
    if (values.length === 0) return NO_EXPRESSION;
    const component = outermostFunction(target);
    if (component === undefined) return { kind: "found", values };
    return { kind: "found", values, component };
}
