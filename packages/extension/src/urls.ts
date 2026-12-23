import type { SourceLocation } from "@rastro/core";
import { formatSource, TRACE_PATH } from "@rastro/unplugin/protocol";

// O middleware do Vite que o overlay de erro usa para abrir o arquivo no editor.
const EDITOR_PATH = "/__open-in-editor";

export function traceUrl(origin: string, location: SourceLocation): string {
    const url = new URL(TRACE_PATH, origin);
    url.search = new URLSearchParams({ file: location.file, line: String(location.line), column: String(location.column) }).toString();
    return url.href;
}

export function editorUrl(origin: string, location: SourceLocation): string {
    const url = new URL(EDITOR_PATH, origin);
    url.searchParams.set("file", formatSource(location));
    return url.href;
}
