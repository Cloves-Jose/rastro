import { SOURCE_ATTRIBUTE } from "@rastro/unplugin/protocol";

/** O que a barra precisa saber da página: a origem e a posição do elemento selecionado. */
export interface Selection {
    readonly origin: string;
    readonly source: string | null;
    /** Se a posição veio de um ancestral, porque o elemento selecionado não tinha a sua. */
    readonly ancestor: boolean;
}

// Roda na página inspecionada, onde `$0` é o elemento selecionado na aba Elements. Um nó de texto vale
// pelo elemento pai; um elemento sem posição, como o de uma biblioteca, pelo ancestral mais próximo que tenha.
export const SELECTION_SCRIPT = `(() => {
    const selected = $0;
    const element = selected instanceof Element ? selected : selected?.parentElement ?? null;
    const marked = element?.closest(${JSON.stringify(`[${SOURCE_ATTRIBUTE}]`)}) ?? null;
    return {
        origin: location.origin,
        source: marked?.getAttribute(${JSON.stringify(SOURCE_ATTRIBUTE)}) ?? null,
        ancestor: marked !== null && marked !== element,
    };
})()`;

/** O resultado do script, conferido: uma página pode redefinir o que quiser. */
export function readSelection(value: unknown): Selection | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const { origin, source, ancestor } = value as Record<string, unknown>;
    if (typeof origin !== "string" || typeof ancestor !== "boolean") return undefined;
    if (typeof source !== "string" && source !== null) return undefined;
    return { origin, source, ancestor };
}
