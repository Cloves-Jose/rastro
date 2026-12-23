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

/** Acrescenta a posição no código a cada elemento HTML do JSX; `undefined` quando não há nenhum. */
export function markJsx(input: MarkInput): Marked | undefined {
    const sourceFile = ts.createSourceFile(input.fileName, input.code, ts.ScriptTarget.Latest);
    const openings = findIntrinsicOpenings(sourceFile);
    if (openings.length === 0) return undefined;
    const output = new MagicString(input.code);
    for (const opening of openings) {
        output.appendLeft(opening.tagName.getEnd(), ` ${SOURCE_ATTRIBUTE}={${JSON.stringify(sourceOf(sourceFile, opening, input.relativePath))}}`);
    }
    return { code: output.toString(), map: output.generateMap({ hires: true, source: input.fileName, includeContent: true }) };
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
