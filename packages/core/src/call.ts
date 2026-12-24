import { Node, type CallExpression } from "ts-morph";
import type { TraceContext } from "./context.js";
import { calleeOrigins, traceReturns } from "./function-origin.js";
import type { OriginNode } from "./origin.js";
import { isPropertyRead, WHOLE_VALUE, type PropertyPath } from "./property-path.js";
import { isMemoHook, memoizedValues } from "./react-hooks.js";

/**
 * Uma chamada no caminho do valor contribui com três coisas: a função chamada (com o que ela consome),
 * o objeto em que foi chamada (`itens` em `itens.reduce(...)`) e os argumentos.
 */
export function traceCall(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    return traceCallPath(call, WHOLE_VALUE, context);
}

/** Com um caminho, como em `useCarrinho().total`, a função chamada contribui só com o que devolve nele. */
export function traceCallPath(call: CallExpression, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    if (isMemoHook(call)) return memoizedValues(call).flatMap((value) => context.tracePath(value, path, context));
    return [...calledOrigins(call, path, context), ...receiverOrigins(call, context), ...argumentOrigins(call, context)];
}

// Os argumentos continuam no rastro porque a análise não liga um parâmetro da função ao argumento da chamada.
function calledOrigins(call: CallExpression, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    if (!isPropertyRead(path)) return calleeOrigins(call, context);
    const called = traceReturns(call, context, (value, inner) => inner.tracePath(value, path, inner));
    if (called === undefined) return calleeOrigins(call, context);
    return [called];
}

function receiverOrigins(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    const callee = call.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return context.traceExpression(callee.getExpression(), context);
    return [];
}

function argumentOrigins(call: CallExpression, context: TraceContext): readonly OriginNode[] {
    return call.getArguments().flatMap((argument) => context.traceExpression(argument, context));
}
