import type { SourceLocation } from "@rastro/core";
import type { Translate } from "./messages.js";
import { readSelection, SELECTION_SCRIPT } from "./selection.js";
import { traceSelection, type Fetch, type PaneState } from "./trace.js";
import { editorUrl, resourceUrl } from "./urls.js";
import { renderPane, type PaneActions } from "./view.js";

/** O que a barra usa do DevTools: a extensão de verdade passa o `chrome.devtools`, os testes uma imitação. */
export interface DevtoolsHost {
    /** Avalia uma expressão na página inspecionada. */
    readonly evaluate: (script: string) => Promise<unknown>;
    readonly onSelectionChanged: (listener: () => void) => void;
    readonly onNavigated: (listener: () => void) => void;
    /** Abre a URL na aba Sources, com linha e coluna a partir de 1. */
    readonly openResource: (url: string, location: SourceLocation) => void;
    readonly fetch: Fetch;
    readonly translate: Translate;
}

/** Liga a barra ao DevTools e devolve a função que a atualiza, que termina quando o rastro aparece. */
export function startPane(host: DevtoolsHost, container: HTMLElement): () => Promise<void> {
    const actions = actionsFor(host);
    const show = (state: PaneState): void => container.replaceChildren(renderPane(state, actions));
    let latest = 0;
    const refresh = async (): Promise<void> => {
        const request = ++latest;
        show({ kind: "loading" });
        const state = await traceSelection(await selectionIn(host), host.fetch);
        // A seleção pode ter mudado enquanto o dev server respondia: só vale o pedido mais recente.
        if (request === latest) show(state);
    };
    host.onSelectionChanged(() => void refresh());
    host.onNavigated(() => void refresh());
    void refresh();
    return refresh;
}

function actionsFor(host: DevtoolsHost): PaneActions {
    return {
        translate: host.translate,
        openInSources: (origin, location) => host.openResource(resourceUrl(origin, location), location),
        openInEditor: (origin, location) => void host.fetch(editorUrl(origin, location)).catch(() => undefined),
    };
}

// Em páginas que o DevTools não deixa avaliar, como as do próprio Chrome, não há seleção.
async function selectionIn(host: DevtoolsHost) {
    try {
        return readSelection(await host.evaluate(SELECTION_SCRIPT));
    } catch {
        return undefined;
    }
}
