import { Node, Project, ts, type SourceFile } from "ts-morph";
import type { TraceContext } from "./context.js";
import { traceExpression, tracePath } from "./expression.js";
import { findJsxExpressions, findPropValues, type JsxLookup } from "./jsx.js";
import { locate, normalizeRoot, resolveFile } from "./location.js";
import type { OriginNode, SourceLocation, TraceResult } from "./origin.js";

export interface Analyzer {
    /** O rastro do valor que está na posição de um arquivo `.tsx` ou `.jsx`. */
    trace(position: SourceLocation): TraceResult;
    /**
     * O rastro do valor que um elemento passa a uma prop. A posição é a do elemento no pai, como em
     * `<Preco valor={total} />`: é o React, na página, que sabe qual pai criou o componente.
     */
    traceProp(usage: SourceLocation, prop: string): TraceResult;
    /** Avisa que um arquivo mudou no disco: o próximo rastro relê o arquivo, se já o tinha lido. */
    invalidate(file: string): void;
}

export interface AnalyzerOptions {
    /** A raiz do projeto: os caminhos de entrada e de saída são relativos a ela. */
    readonly root: string;
    /** O `tsconfig.json` do projeto, para resolver os aliases de import como no build. */
    readonly tsConfigFilePath?: string;
}

/** Arquivos que existem só na memória, com caminhos relativos a uma raiz virtual: para testes e demonstrações. */
export type InMemoryFiles = Readonly<Record<string, string>>;

const MEMORY_ROOT = "/";

// Sem tsconfig, as opções de um projeto Vite com React.
const DEFAULT_COMPILER_OPTIONS = {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    allowJs: true,
    strict: true,
};

export function createAnalyzer(options: AnalyzerOptions): Analyzer {
    const project = options.tsConfigFilePath === undefined
        ? new Project({ compilerOptions: DEFAULT_COMPILER_OPTIONS })
        : new Project({ tsConfigFilePath: options.tsConfigFilePath, skipAddingFilesFromTsConfig: true });
    // Num projeto em disco, o arquivo pode ter mudado desde o último rastro: o dev está editando.
    return analyzerFor(project, normalizeRoot(options.root), (sourceFile) => sourceFile.refreshFromFileSystemSync());
}

export function createAnalyzerFromFiles(files: InMemoryFiles): Analyzer {
    const project = new Project({ useInMemoryFileSystem: true, compilerOptions: DEFAULT_COMPILER_OPTIONS });
    for (const [file, text] of Object.entries(files)) project.createSourceFile(resolveFile(MEMORY_ROOT, file), text);
    return analyzerFor(project, MEMORY_ROOT, () => undefined);
}

type Refresh = (sourceFile: SourceFile) => unknown;

/** Procura no arquivo os trechos do JSX que interessam a um pedido. */
type Find = (sourceFile: SourceFile, offset: number) => JsxLookup;

function analyzerFor(project: Project, root: string, refresh: Refresh): Analyzer {
    const traceWith = (position: SourceLocation, find: Find): TraceResult => {
        const file = resolveFile(root, position.file);
        const sourceFile = project.getSourceFile(file) ?? project.addSourceFileAtPathIfExists(file);
        if (sourceFile === undefined) return { kind: "file-not-found", file: position.file };
        refresh(sourceFile);
        return traceInFile(sourceFile, { root, position, find });
    };
    return {
        trace: (position) => traceWith(position, findJsxExpressions),
        traceProp: (usage, prop) => traceWith(usage, (sourceFile, offset) => findPropValues(sourceFile, offset, prop)),
        invalidate: (file) => {
            const sourceFile = project.getSourceFile(resolveFile(root, file));
            if (sourceFile !== undefined) refresh(sourceFile);
        },
    };
}

interface TraceRequest {
    readonly root: string;
    readonly position: SourceLocation;
    readonly find: Find;
}

function traceInFile(sourceFile: SourceFile, request: TraceRequest): TraceResult {
    const offset = offsetAt(sourceFile, request.position);
    if (offset.kind === "outside") return { kind: "position-outside-file", position: request.position };
    const lookup = request.find(sourceFile, offset.value);
    if (lookup.kind === "no-expression") return { kind: "no-expression", position: request.position };
    const context = contextFor(request.root, lookup.component);
    return { kind: "traced", origins: lookup.values.map((value) => valueOrigin(value, context)) };
}

type Offset = { readonly kind: "inside"; readonly value: number } | { readonly kind: "outside" };

function offsetAt(sourceFile: SourceFile, position: SourceLocation): Offset {
    const lineStarts = sourceFile.compilerNode.getLineStarts();
    const lineStart = lineStarts[position.line - 1];
    const lineEnd = lineStarts[position.line] ?? sourceFile.getEnd() + 1;
    const value = (lineStart ?? 0) + position.column - 1;
    if (lineStart === undefined || position.column < 1 || value >= lineEnd) return { kind: "outside" };
    return { kind: "inside", value };
}

function contextFor(root: string, component: TraceContext["component"]): TraceContext {
    const base: TraceContext = { root, path: new Set<Node>(), traceExpression, tracePath };
    return component === undefined ? base : { ...base, component };
}

function valueOrigin(value: Node, context: TraceContext): OriginNode {
    const inner = innerExpression(value);
    const children = inner === undefined ? [] : traceExpression(inner, context);
    return { kind: "expression", name: value.getText(), location: locate(value, context.root), children };
}

// Um texto fixo ou um atributo sem valor é o próprio valor: não há o que seguir.
function innerExpression(value: Node): Node | undefined {
    if (Node.isJsxExpression(value) || Node.isJsxSpreadAttribute(value)) return value.getExpression();
    return undefined;
}
