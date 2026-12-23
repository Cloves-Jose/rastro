import path from "node:path";
import type { Node } from "ts-morph";
import type { SourceLocation } from "./origin.js";

/** O ts-morph usa barras normais em todos os sistemas; a raiz precisa estar no mesmo formato. */
export function normalizeRoot(root: string): string {
    return root.replaceAll("\\", "/");
}

export function locate(node: Node, root: string): SourceLocation {
    const sourceFile = node.getSourceFile();
    const { line, column } = sourceFile.getLineAndColumnAtPos(node.getStart());
    return { file: path.posix.relative(root, sourceFile.getFilePath()), line, column };
}

/** Aceita o caminho relativo à raiz, ou absoluto em qualquer sistema. */
export function resolveFile(root: string, file: string): string {
    const normalized = normalizeRoot(file);
    if (isAbsolute(normalized)) return normalized;
    return path.posix.join(root, normalized);
}

function isAbsolute(file: string): boolean {
    return path.posix.isAbsolute(file) || path.win32.isAbsolute(file);
}
