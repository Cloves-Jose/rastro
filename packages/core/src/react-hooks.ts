import { Node, SyntaxKind, type CallExpression } from "ts-morph";
import { resolveDeclaration } from "./declaration.js";
import { isFunctionNode } from "./function-node.js";

// Os hooks do React que mudam o caminho do valor. Os demais são tratados como qualquer função externa.
const REACT_MODULE = "react";
const MEMO_HOOKS = new Set(["useMemo"]);
const STATE_HOOKS = new Set(["useState", "useReducer"]);

/** `useMemo(() => valor)`: o valor vem do que o callback devolve, não do hook. */
export function isMemoHook(call: CallExpression): boolean {
    return isReactHook(call, MEMO_HOOKS);
}

/** `const [valor, setValor] = useState(inicial)`. */
export function isStateHook(node: Node | undefined): node is CallExpression {
    return Node.isCallExpression(node) && isReactHook(node, STATE_HOOKS);
}

/** O que o primeiro argumento do hook devolve: a expressão de uma arrow curta, ou os `return` do corpo. */
export function memoizedValues(call: CallExpression): readonly Node[] {
    const callback = call.getArguments()[0];
    if (Node.isArrowFunction(callback) || Node.isFunctionExpression(callback)) return returnedValues(callback);
    return [];
}

function isReactHook(call: CallExpression, names: ReadonlySet<string>): boolean {
    const name = hookName(call);
    if (!names.has(name.getText())) return false;
    const declaration = resolveDeclaration(name);
    return declaration.kind === "external" && declaration.module === REACT_MODULE;
}

/** `useMemo(...)` ou `React.useMemo(...)`. */
function hookName(call: CallExpression): Node {
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return callee.getNameNode();
    return callee;
}

function returnedValues(callback: Node & { getBody(): Node }): readonly Node[] {
    const body = callback.getBody();
    if (!Node.isBlock(body)) return [body];
    return body
        .getDescendantsOfKind(SyntaxKind.ReturnStatement)
        .filter((statement) => ownerFunction(statement) === callback)
        .flatMap((statement) => statement.getExpression() ?? []);
}

function ownerFunction(node: Node): Node | undefined {
    return node.getFirstAncestor(isFunctionNode);
}
