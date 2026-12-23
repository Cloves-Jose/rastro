import { browser } from "wxt/browser";
import type { DevtoolsHost } from "./pane.js";

/** O `DevtoolsHost` de verdade. As APIs do DevTools só devolvem Promise em versões recentes do Chrome. */
export function createChromeHost(): DevtoolsHost {
    return {
        evaluate,
        onSelectionChanged: (listener) => browser.devtools.panels.elements.onSelectionChanged.addListener(listener),
        onNavigated: (listener) => browser.devtools.network.onNavigated.addListener(() => listener()),
        fetch: (url) => fetch(url),
        translate: (key) => browser.i18n.getMessage(key),
    };
}

function evaluate(script: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
        browser.devtools.inspectedWindow.eval<unknown>(script, (result, exception) => {
            if (exception === undefined) resolve(result);
            else reject(new Error(exception.value ?? exception.description));
        });
    });
}
