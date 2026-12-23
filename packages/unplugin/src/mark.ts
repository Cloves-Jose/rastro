import type { SourceLocation } from "@rastro/core";
import MagicString, { type SourceMap } from "magic-string";
import { ts } from "ts-morph";
import { formatSource, SOURCE_ATTRIBUTE } from "./protocol.js";

export interface MarkInput {
    readonly code: string;
    /** O caminho absoluto, que define se o arquivo é `.tsx` ou `.jsx`. */
    readonly fileName: string;
    /** O caminho relativo à raiz do projeto, que vai no atributo. */
    readonly relativePath: string;
}

export interface Marked {
    readonly code: string;
    readonly map: SourceMap;
}

/** Onde a marcação acrescenta o atributo: logo depois do nome da tag, com linha e coluna do código original. */
interface Mark {
    readonly offset: number;
    readonly line: number;
    readonly column: number;
    readonly text: string;
}

/** Acrescenta a posição no código a cada elemento HTML do JSX; `undefined` quando não há nenhum. */
export function markJsx(input: MarkInput): Marked | undefined {
    const marks = marksOf(input);
    if (marks.length === 0) return undefined;
    const output = new MagicString(input.code);
    for (const mark of marks) output.appendLeft(mark.offset, mark.text);
    return { code: output.toString(), map: output.generateMap({ hires: true, source: input.fileName, includeContent: true }) };
}

/**
 * O compilador do JSX recebe o código já marcado: numa linha com um elemento HTML antes, a coluna que ele passa
 * ao `jsxDEV` anda para a direita. A marcação não acrescenta linhas, então basta descontar o texto dela na linha.
 */
export function originalPosition(input: MarkInput, position: SourceLocation): SourceLocation {
    let shift = 0;
    for (const mark of marksOf(input).filter((candidate) => candidate.line === position.line)) {
        if (position.column < mark.column + shift) break;
        shift += mark.text.length;
    }
    return { ...position, column: position.column - shift };
}

// As marcas saem na ordem do código, que é a ordem em que deslocam as colunas.
function marksOf(input: MarkInput): readonly Mark[] {
    const sourceFile = ts.createSourceFile(input.fileName, input.code, ts.ScriptTarget.Latest);
    return findIntrinsicOpenings(sourceFile).map((opening) => markOf(sourceFile, opening, input.relativePath));
}

function markOf(sourceFile: ts.SourceFile, opening: Opening, relativePath: string): Mark {
    const offset = opening.tagName.getEnd();
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(offset);
    const text = ` ${SOURCE_ATTRIBUTE}={${JSON.stringify(sourceOf(sourceFile, opening, relativePath))}}`;
    return { offset, line: line + 1, column: character + 1, text };
}

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function findIntrinsicOpenings(sourceFile: ts.SourceFile): readonly Opening[] {
    const found: Opening[] = [];
    const visit = (node: ts.Node): void => {
        if (isIntrinsicOpening(node)) found.push(node);
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    return found;
}

// Só elementos HTML: um componente não necessariamente repassa a prop até o DOM.
function isIntrinsicOpening(node: ts.Node): node is Opening {
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return false;
    return ts.isIdentifier(node.tagName) && /^[a-z]/.test(node.tagName.text);
}

// Sem os ponteiros para o pai, que o parser não monta por padrão, o nó não sabe o próprio arquivo.
function sourceOf(sourceFile: ts.SourceFile, opening: Opening, relativePath: string): string {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(opening.getStart(sourceFile));
    return formatSource({ file: relativePath, line: line + 1, column: character + 1 });
}
