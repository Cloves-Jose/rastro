import { Node, type CallExpression } from "ts-morph";
import type { TraceContext } from "./context.js";
import { calleeOrigins } from "./function-origin.js";
import type { OriginNode } from "./origin.js";
import { isMemoHook, memoizedValues } from "./react-hooks.js";

/**
 * Uma chamada no caminho do valor contribui com três coisas: a função chamada (com o que ela consome),
 * o objeto em que foi chamada (`itens` em `itens.reduce(...)`) e os argumentos.
 */
export function traceCall(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    if (isMemoHook(call)) return memoizedValues(call).flatMap((value) => context.traceExpression(value, context));
    return [...calleeOrigins(call, context), ...receiverOrigins(call, context), ...argumentOrigins(call, context)];
}

function receiverOrigins(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return context.traceExpression(callee.getExpression(), context);
    return [];
}

function argumentOrigins(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    return call.getArguments().flatMap((argument) => context.traceExpression(argument, context));
}
