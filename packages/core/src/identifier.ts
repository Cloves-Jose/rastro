import { Node, SyntaxKind, type BindingElement, type Identifier, type VariableDeclaration } from "ts-morph";
import { expandOrigin, leafOrigin, type TraceContext } from "./context.js";
import { resolveDeclaration } from "./declaration.js";
import { functionOriginOf, isFunctionDeclaration } from "./function-origin.js";
import type { OriginNode } from "./origin.js";
import { isComponentParameter, propOrigin } from "./props.js";
import { isStateHook } from "./react-hooks.js";

type DeclarationTracer = (declaration: Node, context: TraceContext) => readonly OriginNode[];

/** Um nome usado no JSX ou numa inicialização, seguido até onde foi declarado. */
export function traceIdentifier(identifier: Identifier, context: TraceContext): readonly OriginNode[] {
    const declaration = resolveDeclaration(identifier);
    switch (declaration.kind) {
        case "project":
            return traceDeclaration(declaration.node, context);
        case "external":
            return [{ kind: "external", name: identifier.getText(), module: declaration.module, children: [] }];
        case "builtin":
        case "unknown":
            return [];
    }
}

const declarationTracers: Partial<Record<SyntaxKind, DeclarationTracer>> = {
    [SyntaxKind.VariableDeclaration]: (node, context) => traceVariable(node as VariableDeclaration, context),
    [SyntaxKind.BindingElement]: (node, context) => traceBinding(node as BindingElement, context),
    [SyntaxKind.Parameter]: (node, context) => traceParameter(node, context),
    [SyntaxKind.FunctionDeclaration]: functionOriginOf,
};

function traceDeclaration(declaration: Node, context: TraceContext): readonly OriginNode[] {
    const tracer = declarationTracers[declaration.getKind()] ?? traceOtherDeclaration;
    return tracer(declaration, context);
}

/** Uma enum, uma classe ou outra declaração que não guarda um valor calculado: só a posição. */
function traceOtherDeclaration(declaration: Node, context: TraceContext): readonly OriginNode[] {
    return [leafOrigin({ kind: "variable", name: nameOf(declaration), node: declaration }, context)];
}

function traceVariable(declaration: VariableDeclaration, context: TraceContext): readonly OriginNode[] {
    if (isFunctionDeclaration(declaration)) return functionOriginOf(declaration, context);
    return [valueOrigin(declaration, declaration.getInitializer(), context)];
}

function valueOrigin(declaration: Node, initializer: Node | undefined, context: TraceContext): OriginNode {
    const seed = { kind: "variable", name: nameOf(declaration), node: declaration } as const;
    return expandOrigin(seed, context, (inner) => traceOptional(initializer, inner));
}

function traceOptional(node: Node | undefined, context: TraceContext): readonly OriginNode[] {
    if (node === undefined) return [];
    return context.traceExpression(node, context);
}

/** `const { total } = pedido`, `const [valor] = useState(0)` ou `function Preco({ valor })`. */
function traceBinding(binding: BindingElement, context: TraceContext): readonly OriginNode[] {
    const parameter = binding.getFirstAncestorByKind(SyntaxKind.Parameter);
    if (parameter !== undefined) return parameterOrigins(binding, parameter, context);
    const variable = binding.getFirstAncestorByKindOrThrow(SyntaxKind.VariableDeclaration);
    if (isStateHook(variable.getInitializer())) return [stateOrigin(binding, variable, context)];
    return [valueOrigin(binding, variable.getInitializer(), context)];
}

/** O valor inicial é a única origem que a análise estática enxerga; quem chama o setter só aparece em runtime. */
function stateOrigin(binding: BindingElement, variable: VariableDeclaration, context: TraceContext): OriginNode {
    const initial = variable.getInitializerIfKindOrThrow(SyntaxKind.CallExpression).getArguments()[0];
    return expandOrigin({ kind: "state", name: binding.getName(), node: binding }, context, (inner) =>
        traceOptional(initial, inner),
    );
}

function traceParameter(parameter: Node, context: TraceContext): readonly OriginNode[] {
    return parameterOrigins(parameter, parameter, context);
}

/**
 * - Parâmetro do componente: é uma prop, que vem do pai.
 * - Parâmetro de um callback como em `itens.map((item) => ...)`: o valor vem de `itens`.
 * - Qualquer outro: um valor local que a análise estática não consegue seguir.
 */
function parameterOrigins(declaration: Node, parameter: Node, context: TraceContext): readonly OriginNode[] {
    if (isComponentParameter(parameter, context)) return [propOrigin(declaration, context)];
    const receiver = callbackReceiver(parameter.getParentOrThrow());
    if (receiver === undefined) return [];
    return [valueOrigin(declaration, receiver, context)];
}

function callbackReceiver(callback: Node): Node | undefined {
    const call = callback.getParentIfKind(SyntaxKind.CallExpression);
    const callee = call?.getExpression();
    if (Node.isPropertyAccessExpression(callee)) return callee.getExpression();
    return undefined;
}

function nameOf(declaration: Node): string {
    const name = (declaration as Node & { getName?: () => string | undefined }).getName?.();
    return name ?? declaration.getText();
}
