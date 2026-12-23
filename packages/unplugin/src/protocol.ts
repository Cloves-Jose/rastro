// O contrato entre o plugin e a extensão do DevTools: ela lê o atributo no DOM e chama o endpoint.
// Sem dependências do Node, porque também roda no navegador.
import type { SourceLocation, TraceResult } from "@rastro/core";

/** O atributo que leva a posição de cada elemento do JSX até o DOM. */
export const SOURCE_ATTRIBUTE = "data-rastro-source";

/** O caminho do endpoint no dev server; os parâmetros são `file`, `line` e `column`. */
export const TRACE_PATH = "/__rastro/trace";

/** O parâmetro opcional do endpoint: o rastro passa a ser o do valor que o elemento na posição passa a essa prop. */
export const PROP_PARAM = "prop";

/**
 * Na página, em desenvolvimento: um `WeakMap` das props de cada elemento de componente para a posição
 * (`SourceLocation`, com o caminho absoluto) em que o pai o criou. A fiber do componente guarda as mesmas props.
 */
export const USAGES_GLOBAL = "__RASTRO_USAGES__";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** O endpoint só responde e a extensão só pergunta a um dev server na própria máquina. */
export function isLocalHostname(hostname: string): boolean {
    return LOCAL_HOSTNAMES.has(hostname);
}

export type InvalidReason = "missing-file" | "invalid-line" | "invalid-column" | "file-outside-root" | "missing-prop";

/** O que o endpoint responde: o rastro, um pedido mal formado (400) ou um pedido de fora da máquina (403). */
export type TraceResponse =
    | TraceResult
    | { readonly kind: "invalid-request"; readonly reason: InvalidReason }
    | { readonly kind: "forbidden" };

/** O valor do atributo: `arquivo:linha:coluna`. */
export function formatSource(location: SourceLocation): string {
    return `${location.file}:${location.line}:${location.column}`;
}

/** Lê linha e coluna da direita, porque o nome do arquivo pode ter dois-pontos. */
export function parseSource(value: string): SourceLocation | undefined {
    const match = /^(.+):(\d+):(\d+)$/.exec(value);
    const line = positiveInteger(match?.[2]);
    const column = positiveInteger(match?.[3]);
    if (match?.[1] === undefined || line === undefined || column === undefined) return undefined;
    return { file: match[1], line, column };
}

/** Linhas e colunas contam a partir de 1, como nos editores. */
export function positiveInteger(text: string | null | undefined): number | undefined {
    return typeof text === "string" && /^[1-9]\d*$/.test(text) ? Number(text) : undefined;
}
