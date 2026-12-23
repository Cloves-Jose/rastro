import { Node, SyntaxKind, type CallExpression } from "ts-morph";
import { expandOrigin, type TraceContext } from "./context.js";
import { resolveDeclaration, type Declaration } from "./declaration.js";
import { dedupe } from "./dedupe.js";
import { locate } from "./location.js";
import type { OriginNode } from "./origin.js";

/** Uma função do projeto: o nome que aparece no rastro, onde ela está e o corpo onde procurar o que ela consome. */
interface FunctionTarget {
    readonly name: string;
    readonly anchor: Node;
    readonly body: Node;
}

const ANONYMOUS = "(anonymous)";

/** A função que uma chamada executa, com as funções que ela consome; vazio para a biblioteca padrão. */
export function calleeOrigins(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    const declaration = resolveDeclaration(calleeName(call));
    return originsOfCallee(declaration, call, context);
}

/** O nome de uma declaração que é uma função, como `function f` ou `const f = () => ...`, vira um nó de função. */
export function functionOriginOf(declaration: Node, context: TraceContext): readonly OriginNode[] {
    const target = functionTargetOf(declaration);
    if (target === undefined) return [];
    return [functionOrigin(target, context)];
}

export function isFunctionDeclaration(declaration: Node): boolean {
    return functionTargetOf(declaration) !== undefined;
}

function calleeName(call: CallExpression): Node {
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return callee.getNameNode();
    return callee;
}

function originsOfCallee(declaration: Declaration, call: CallExpression, context: TraceContext): readonly OriginNode[] {
    switch (declaration.kind) {
        case "project":
            return functionOriginOf(declaration.node, context);
        case "external":
            return [{ kind: "external", name: `${calleeName(call).getText()}()`, module: declaration.module, children: [] }];
        case "builtin":
            return [];
        case "unknown":
            return [unresolvedCall(call, context)];
    }
}

function unresolvedCall(call: CallExpression, context: TraceContext): OriginNode {
    return { kind: "unresolved", name: `${call.getExpression().getText()}()`, location: locate(call, context.root), children: [] };
}

function functionTargetOf(declaration: Node): FunctionTarget | undefined {
    if (Node.isFunctionDeclaration(declaration) || Node.isMethodDeclaration(declaration)) {
        return { name: `${declaration.getName() ?? ANONYMOUS}()`, anchor: declaration, body: declaration };
    }
    if (Node.isVariableDeclaration(declaration)) return variableFunctionTarget(declaration);
    return undefined;
}

function variableFunctionTarget(declaration: Node & { getName(): string; getInitializer(): Node | undefined }): FunctionTarget | undefined {
    const initializer = declaration.getInitializer();
    if (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer)) {
        return { name: `${declaration.getName()}()`, anchor: declaration, body: initializer };
    }
    return undefined;
}

function functionOrigin(target: FunctionTarget, context: TraceContext): OriginNode {
    return expandOrigin({ kind: "function", name: target.name, node: target.anchor }, context, (inner) =>
        dependencies(target.body, inner),
    );
}

/** O que uma função consome: as funções que ela chama, em qualquer ponto do corpo. */
function dependencies(body: Node, context: TraceContext): readonly OriginNode[] {
    const calls = body.getDescendantsOfKind(SyntaxKind.CallExpression);
    return dedupe(calls.flatMap((call) => calleeOrigins(call, context)));
}
