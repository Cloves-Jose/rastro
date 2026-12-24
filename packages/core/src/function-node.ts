import { Node, SyntaxKind } from "ts-morph";

/** Uma função com corpo, como uma arrow, uma `function` ou um método. */
export type FunctionLike = Node & { getBody(): Node | undefined };

/**
 * Qualquer função com corpo próprio. O `isFunctionLikeDeclaration` do ts-morph deixa de fora a `function` usada
 * como valor, como em `memo(function Preco() {...})`.
 */
export function isFunctionNode(node: Node): boolean {
    return Node.isFunctionLikeDeclaration(node) || Node.isFunctionExpression(node);
}

/** O que a função devolve: a expressão de uma arrow curta, ou os `return` do próprio corpo, sem os das funções internas. */
export function returnedValues(fn: FunctionLike): readonly Node[] {
    const body = fn.getBody();
    if (body === undefined) return [];
    if (!Node.isBlock(body)) return [body];
    return body
        .getDescendantsOfKind(SyntaxKind.ReturnStatement)
        .filter((statement) => ownerFunction(statement) === fn)
        .flatMap((statement) => statement.getExpression() ?? []);
}

function ownerFunction(node: Node): Node | undefined {
    return node.getFirstAncestor(isFunctionNode);
}
