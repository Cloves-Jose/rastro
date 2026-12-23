import { Node } from "ts-morph";

/**
 * Qualquer função com corpo próprio. O `isFunctionLikeDeclaration` do ts-morph deixa de fora a `function` usada
 * como valor, como em `memo(function Preco() {...})`.
 */
export function isFunctionNode(node: Node): boolean {
    return Node.isFunctionLikeDeclaration(node) || Node.isFunctionExpression(node);
}
