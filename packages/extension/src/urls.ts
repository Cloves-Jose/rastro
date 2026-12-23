import type { SourceLocation } from "@rastro/core";
import { formatSource, PROP_PARAM, TRACE_PATH } from "@rastro/unplugin/protocol";

// O middleware do Vite que o overlay de erro usa para abrir o arquivo no editor.
const EDITOR_PATH = "/__open-in-editor";

export function traceUrl(origin: string, location: SourceLocation): string {
    const url = new URL(TRACE_PATH, origin);
    url.search = new URLSearchParams({ file: location.file, line: String(location.line), column: String(location.column) }).toString();
    return url.href;
}

/** O pedido pelo valor que o elemento na posição passa a uma prop. */
export function propUrl(origin: string, usage: SourceLocation, prop: string): string {
    const url = new URL(traceUrl(origin, usage));
    url.searchParams.set(PROP_PARAM, prop);
    return url.href;
}

export function editorUrl(origin: string, location: SourceLocation): string {
    const url = new URL(EDITOR_PATH, origin);
    url.searchParams.set("file", formatSource(location));
    return url.href;
}
