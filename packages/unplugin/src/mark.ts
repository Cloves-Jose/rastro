import type { SourceLocation } from "@rastro/core";
import MagicString, { type SourceMap } from "magic-string";
import { ts } from "ts-morph";
import { formatSource, SOURCE_ATTRIBUTE } from "./protocol.js";

export interface MarkInput {
    /** O código depois do compilador do JSX, com o runtime automático de desenvolvimento. */
    readonly code: string;
    readonly fileName: string;
    /** O caminho relativo à raiz do projeto, que vai no atributo. */
    readonly relativePath: string;
}

export interface Marked {
    readonly code: string;
    readonly map: SourceMap;
}

/** Os argumentos do `jsxDEV`: tipo, props, key, se os filhos são estáticos e a posição no código. */
const PROPS_ARGUMENT = 1;
const SOURCE_ARGUMENT = 4;

/** Um texto que a marcação acrescenta ao código. */
interface Insertion {
    readonly offset: number;
    readonly text: string;
}

/**
 * Acrescenta a posição no código a cada elemento HTML que o compilador do JSX criou; `undefined` quando não há
 * nenhum. A posição é a que o próprio compilador passa ao `jsxDEV`: a mesma que o runtime do Rastro guarda para
 * os componentes, contada no código que o dev escreveu.
 */
export function markJsx(input: MarkInput): Marked | undefined {
    const insertions = insertionsOf(input);
    if (insertions.length === 0) return undefined;
    const output = new MagicString(input.code);
    for (const insertion of insertions) output.appendLeft(insertion.offset, insertion.text);
    return { code: output.toString(), map: output.generateMap({ hires: true, source: input.fileName, includeContent: true }) };
}

function insertionsOf(input: MarkInput): readonly Insertion[] {
    const sourceFile = ts.createSourceFile(input.fileName, input.code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    return findIntrinsicCalls(sourceFile).flatMap((call) => markOf(sourceFile, call, input.relativePath));
}

/** Uma chamada ao `jsxDEV` de um elemento HTML, com as props e a posição que o compilador escreveu. */
interface IntrinsicCall {
    readonly props: ts.Expression;
    readonly line: number;
    readonly column: number;
}

/**
 * O atributo vem antes das outras props, para que um spread do código possa substituí-lo. Quando o compilador monta
 * as props com uma chamada, como o `_objectSpread` do Babel para navegadores antigos, a chamada vira um spread.
 */
function markOf(sourceFile: ts.SourceFile, call: IntrinsicCall, relativePath: string): readonly Insertion[] {
    const location: SourceLocation = { file: relativePath, line: call.line, column: call.column };
    const attribute = `${JSON.stringify(SOURCE_ATTRIBUTE)}: ${JSON.stringify(formatSource(location))},`;
    const start = call.props.getStart(sourceFile);
    if (ts.isObjectLiteralExpression(call.props)) return [{ offset: start + 1, text: ` ${attribute}` }];
    return [{ offset: start, text: `{ ${attribute} ...` }, { offset: call.props.getEnd(), text: " }" }];
}

// Pela forma, e não pelo nome: cada compilador chama o `jsxDEV` por um nome seu (`_jsxDEV`, `_runtime.jsxDEV`).
function findIntrinsicCalls(sourceFile: ts.SourceFile): readonly IntrinsicCall[] {
    const found: IntrinsicCall[] = [];
    const visit = (node: ts.Node): void => {
        const call = ts.isCallExpression(node) ? intrinsicCall(node) : undefined;
        if (call !== undefined) found.push(call);
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    return found;
}

// Só elementos HTML, cujo tipo é o nome da tag: um componente não necessariamente repassa a prop até o DOM.
function intrinsicCall(node: ts.CallExpression): IntrinsicCall | undefined {
    const [type] = node.arguments;
    const props = node.arguments[PROPS_ARGUMENT];
    const source = node.arguments[SOURCE_ARGUMENT];
    if (type === undefined || !ts.isStringLiteral(type) || !/^[a-z]/.test(type.text)) return undefined;
    const position = source === undefined ? undefined : positionOf(source);
    return props === undefined || position === undefined ? undefined : { props, ...position };
}

/** A posição do objeto `{ fileName, lineNumber, columnNumber }` que o compilador passa ao `jsxDEV`. */
function positionOf(source: ts.Expression): Pick<IntrinsicCall, "line" | "column"> | undefined {
    if (!ts.isObjectLiteralExpression(source)) return undefined;
    const line = numberProperty(source, "lineNumber");
    const column = numberProperty(source, "columnNumber");
    return line === undefined || column === undefined ? undefined : { line, column };
}

function numberProperty(object: ts.ObjectLiteralExpression, name: string): number | undefined {
    const property = object.properties.filter(ts.isPropertyAssignment).find((candidate) => ts.isIdentifier(candidate.name) && candidate.name.text === name);
    return property !== undefined && ts.isNumericLiteral(property.initializer) ? Number(property.initializer.text) : undefined;
}
