import { Node, SyntaxKind, type CallExpression } from "ts-morph";
import { expandOrigin, type OriginSeed, type TraceContext } from "./context.js";
import { resolveDeclaration, type Declaration } from "./declaration.js";
import { dedupe } from "./dedupe.js";
import { returnedValues, type FunctionLike } from "./function-node.js";
import { locate } from "./location.js";
import type { OriginNode } from "./origin.js";

/** Uma função do projeto: o nome que aparece no rastro, onde ela está e o corpo onde procurar o que ela consome. */
interface FunctionTarget {
    readonly name: string;
    readonly anchor: Node;
    readonly body: FunctionLike;
}

/** As origens de um valor que a função devolve. */
export type ReturnTracer = (value: Node, context: TraceContext) => readonly OriginNode[];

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

/**
 * A função do projeto que uma chamada executa, com o que `traceReturn` encontra em cada valor devolvido, em vez de
 * tudo o que ela consome; `undefined` quando a função não é do projeto.
 */
export function traceReturns(call: CallExpression, context: TraceContext, traceReturn: ReturnTracer): OriginNode | undefined {
    const target = calledTarget(call);
    if (target === undefined) return undefined;
    return expandOrigin(seedOf(target), context, (inner) =>
        dedupe(returnedValues(target.body).flatMap((value) => traceReturn(value, inner))),
    );
}

export function isFunctionDeclaration(declaration: Node): boolean {
    return functionTargetOf(declaration) !== undefined;
}

function calleeName(call: CallExpression): Node {
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return callee.getNameNode();
    return callee;
}

function calledTarget(call: CallExpression): FunctionTarget | undefined {
    const declaration = resolveDeclaration(calleeName(call));
    if (declaration.kind !== "project") return undefined;
    return functionTargetOf(declaration.node);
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
    return expandOrigin(seedOf(target), context, (inner) => dependencies(target.body, inner));
}

function seedOf(target: FunctionTarget): OriginSeed {
    return { kind: "function", name: target.name, node: target.anchor };
}

/** O que uma função consome: as funções que ela chama, em qualquer ponto do corpo. */
function dependencies(body: Node, context: TraceContext): readonly OriginNode[] {
    const calls = body.getDescendantsOfKind(SyntaxKind.CallExpression);
    return dedupe(calls.flatMap((call) => calleeOrigins(call, context)));
}
