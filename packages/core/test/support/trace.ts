import { createAnalyzerFromFiles, type InMemoryFiles, type OriginNode, type SourceLocation, type TraceResult } from "../../src/index.js";
import { PACKAGES } from "./packages.js";

/** A posição da primeira ocorrência de um trecho, como se o dev tivesse clicado no começo dele. */
export function positionOf(files: InMemoryFiles, file: string, snippet: string): SourceLocation {
    const text = files[file] ?? "";
    const offset = text.indexOf(snippet);
    if (offset < 0) throw new Error(`"${snippet}" não está em ${file}`);
    const before = text.slice(0, offset).split("\n");
    return { file, line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
}

/** O rastro do clique num trecho de um arquivo, com os pacotes de exemplo disponíveis. */
export function traceAt(files: InMemoryFiles, file: string, snippet: string): TraceResult {
    return traceAtPosition(files, positionOf(files, file, snippet));
}

export function traceAtPosition(files: InMemoryFiles, position: SourceLocation): TraceResult {
    return createAnalyzerFromFiles({ ...PACKAGES, ...files }).trace(position);
}

/** Um elemento no código, achado por um trecho, como se o React tivesse dado a posição em que o pai o criou. */
export interface Usage {
    readonly file: string;
    readonly snippet: string;
}

/** O rastro do valor que o elemento passa a uma prop. */
export function tracePropAt(files: InMemoryFiles, usage: Usage, prop: string): TraceResult {
    return createAnalyzerFromFiles({ ...PACKAGES, ...files }).traceProp(positionOf(files, usage.file, usage.snippet), prop);
}

/** O rastro em texto, um nó por linha, para comparar com o esperado de forma legível. */
export function render(result: TraceResult): string {
    if (result.kind !== "traced") return result.kind;
    return result.origins.flatMap((origin) => renderNode(origin, 0)).join("\n");
}

function renderNode(origin: OriginNode, depth: number): readonly string[] {
    const line = `${"  ".repeat(depth)}${origin.kind} ${origin.name}${where(origin)}${origin.cut === undefined ? "" : ` [${origin.cut}]`}`;
    return [line, ...origin.children.flatMap((child) => renderNode(child, depth + 1))];
}

function where(origin: OriginNode): string {
    if (origin.module !== undefined) return ` (${origin.module})`;
    if (origin.location === undefined) return "";
    return ` @${origin.location.file}:${origin.location.line}`;
}

/** Junta as linhas esperadas, para o teste não depender da indentação do arquivo. */
export function lines(...expected: readonly string[]): string {
    return expected.join("\n");
}
