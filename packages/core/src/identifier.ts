import { Node, SyntaxKind, type BindingElement, type Identifier, type VariableDeclaration } from "ts-morph";
import { expandOrigin, leafOrigin, type TraceContext } from "./context.js";
import { dedupe } from "./dedupe.js";
import { resolveDeclaration } from "./declaration.js";
import { functionOriginOf, isFunctionDeclaration } from "./function-origin.js";
import type { OriginNode } from "./origin.js";
import { bindingPath, WHOLE_VALUE, type PropertyPath } from "./property-path.js";
import { isComponentParameter, propOrigin } from "./props.js";
import { isStateHook } from "./react-hooks.js";

// O caminho é o que se lê do valor do nome. Uma declaração que não sabe segui-lo, como um parâmetro, devolve o valor inteiro.
type DeclarationTracer = (declaration: Node, path: PropertyPath, context: TraceContext) => readonly OriginNode[];

type ChildTracer = (context: TraceContext) => readonly OriginNode[];

/** Um nome usado no JSX ou numa inicialização, seguido até onde foi declarado. */
export function traceIdentifier(identifier: Identifier, context: TraceContext): readonly OriginNode[] {
    return traceIdentifierPath(identifier, WHOLE_VALUE, context);
}

/** Só a parte do valor de um nome que `path` lê, como `total` em `pedido.total`. */
export function traceIdentifierPath(identifier: Identifier, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    const declaration = resolveDeclaration(identifier);
    switch (declaration.kind) {
        case "project":
            return traceDeclaration(declaration.node, path, context);
        case "external":
            return [{ kind: "external", name: identifier.getText(), module: declaration.module, children: [] }];
        case "builtin":
        case "unknown":
            return [];
    }
}

const declarationTracers: Partial<Record<SyntaxKind, DeclarationTracer>> = {
    [SyntaxKind.VariableDeclaration]: (node, path, context) => traceVariable(node as VariableDeclaration, path, context),
    [SyntaxKind.BindingElement]: (node, path, context) => traceBinding(node as BindingElement, path, context),
    [SyntaxKind.Parameter]: (node, _path, context) => traceParameter(node, context),
    [SyntaxKind.FunctionDeclaration]: (node, _path, context) => functionOriginOf(node, context),
};

function traceDeclaration(declaration: Node, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    const tracer = declarationTracers[declaration.getKind()] ?? traceOtherDeclaration;
    return tracer(declaration, path, context);
}

/** Uma enum, uma classe ou outra declaração que não guarda um valor calculado: só a posição. */
function traceOtherDeclaration(declaration: Node, _path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    return [leafOrigin({ kind: "variable", name: nameOf(declaration), node: declaration }, context)];
}

function traceVariable(declaration: VariableDeclaration, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    if (isFunctionDeclaration(declaration)) return functionOriginOf(declaration, context);
    return [variableOrigin(declaration, context, (inner) => traceOptional(declaration.getInitializer(), path, inner))];
}

function variableOrigin(declaration: Node, context: TraceContext, childrenOf: ChildTracer): OriginNode {
    return expandOrigin({ kind: "variable", name: nameOf(declaration), node: declaration }, context, childrenOf);
}

function traceOptional(node: Node | undefined, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    if (node === undefined) return [];
    return context.tracePath(node, path, context);
}

/** `const { total } = pedido`, `const [valor] = useState(0)` ou `function Preco({ valor })`. */
function traceBinding(binding: BindingElement, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    const parameter = binding.getFirstAncestorByKind(SyntaxKind.Parameter);
    if (parameter !== undefined) return parameterOrigins(binding, parameter, context);
    const variable = binding.getFirstAncestorByKindOrThrow(SyntaxKind.VariableDeclaration);
    if (isStateHook(variable.getInitializer())) return [stateOrigin(binding, variable, context)];
    return [variableOrigin(binding, context, (inner) => destructuredOrigins(binding, path, inner))];
}

/** O que a desestruturação lê da inicialização e, quando a propriedade falta, o valor padrão (`{ total = 0 }`). */
function destructuredOrigins(binding: BindingElement, path: PropertyPath, context: TraceContext): readonly OriginNode[] {
    const variable = binding.getFirstAncestorByKindOrThrow(SyntaxKind.VariableDeclaration);
    const read = traceOptional(variable.getInitializer(), pathFromInitializer(binding, path), context);
    return dedupe([...read, ...traceOptional(binding.getInitializer(), path, context)]);
}

function pathFromInitializer(binding: BindingElement, path: PropertyPath): PropertyPath {
    const own = bindingPath(binding);
    if (own === undefined) return WHOLE_VALUE;
    return [...own, ...path];
}

/** O valor inicial é a única origem que a análise estática enxerga; quem chama o setter só aparece em runtime. */
function stateOrigin(binding: BindingElement, variable: VariableDeclaration, context: TraceContext): OriginNode {
    const initial = variable.getInitializerIfKindOrThrow(SyntaxKind.CallExpression).getArguments()[0];
    return expandOrigin({ kind: "state", name: binding.getName(), node: binding }, context, (inner) =>
        traceOptional(initial, WHOLE_VALUE, inner),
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
    return [variableOrigin(declaration, context, (inner) => inner.traceExpression(receiver, inner))];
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
