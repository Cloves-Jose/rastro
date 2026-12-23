import MagicString, { type SourceMap } from "magic-string";
import { USAGES_GLOBAL } from "./protocol.js";

/** O módulo que o JSX compilado importa em desenvolvimento, com o runtime automático. */
export const JSX_DEV_RUNTIME = "react/jsx-dev-runtime";

// O "\0" avisa aos outros plugins que o módulo é virtual, e não um arquivo.
export const JSX_SOURCE_MODULE = "\0rastro:jsx-dev-runtime";

// O nome que o módulo tem no source map, para o DevTools escondê-lo das pilhas.
const SOURCE_NAME = "rastro/jsx-dev-runtime.js";

/**
 * O React 19 descarta a posição que o compilador passa ao `jsxDEV`. O runtime do Rastro a guarda, pelas props
 * do elemento, que a fiber do componente recebe a cada render: a posição é sempre a do código atual, mesmo depois
 * de um HMR. Todo o resto vai direto ao React.
 */
const CODE = `import * as runtime from "${JSX_DEV_RUNTIME}";

// Um módulo CommonJS pode chegar com as exportações no default.
const react = runtime.jsxDEV === undefined ? runtime.default : runtime;
const usages = (globalThis.${USAGES_GLOBAL} ??= new WeakMap());

export const Fragment = react.Fragment;

export function jsxDEV(type, props, key, isStaticChildren, source, self) {
    const element = react.jsxDEV(type, props, key, isStaticChildren, source, self);
    if (typeof type !== "string" && source != null) {
        usages.set(element.props, { file: source.fileName, line: source.lineNumber, column: source.columnNumber });
    }
    return element;
}
`;

export interface JsxSourceModule {
    readonly code: string;
    readonly map: SourceMap;
}

/** O código do app recebe o runtime do Rastro; o runtime do Rastro, o do React. */
export function resolveJsxRuntime(id: string, importer: string | undefined): string | undefined {
    return id === JSX_DEV_RUNTIME && importer !== JSX_SOURCE_MODULE ? JSX_SOURCE_MODULE : undefined;
}

// Na lista de ignorados, o frame do runtime do Rastro some das pilhas que o React mostra no console.
export function loadJsxSource(id: string): JsxSourceModule | undefined {
    if (id !== JSX_SOURCE_MODULE) return undefined;
    const map = new MagicString(CODE, { ignoreList: true }).generateMap({ hires: true, source: SOURCE_NAME, includeContent: true });
    return { code: CODE, map };
}
