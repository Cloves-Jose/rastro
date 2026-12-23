// @vitest-environment happy-dom
import type { SourceLocation } from "@rastro/core";
import { describe, expect, test, vi } from "vitest";
import { startPane, type DevtoolsHost } from "../src/pane.js";
import { ORIGINS } from "./support/origins.js";
import { translate } from "./support/translate.js";

const ORIGIN = "http://localhost:5173";

/** Um DevTools de mentira: a seleção e as respostas do dev server são controladas pelo teste. */
function fakeHost() {
    const listeners: (() => void)[] = [];
    const fetched: string[] = [];
    const opened: { url: string; location: SourceLocation }[] = [];
    let source: string | null = "src/Preco.tsx:4:33";
    let respond = (): Promise<Response> => Promise.resolve(Response.json({ kind: "traced", origins: ORIGINS }));
    const host: DevtoolsHost = {
        evaluate: () => Promise.resolve({ origin: ORIGIN, source, ancestor: false }),
        onSelectionChanged: (listener) => listeners.push(listener),
        onNavigated: (listener) => listeners.push(listener),
        openResource: (url, location) => opened.push({ url, location }),
        fetch: (url) => {
            fetched.push(url);
            return respond();
        },
        translate,
    };
    return {
        host, fetched, opened,
        select: (next: string | null) => { source = next; },
        respondWith: (next: typeof respond) => { respond = next; },
        selectionChanged: () => listeners[0]?.(),
    };
}

describe("a barra no DevTools", () => {
    test("mostra o rastro do elemento selecionado ao abrir", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");

        await startPane(fake.host, container)();

        expect(container.querySelector(".name")?.textContent).toBe("{formatarPreco(total)}");
    });

    test("atualiza quando a seleção muda", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");
        const refresh = startPane(fake.host, container);
        await refresh();

        fake.select(null);
        fake.selectionChanged();
        await refresh();

        expect(container.textContent).toBe("Select an element rendered from your project's JSX.");
    });

    test("ignora a resposta de uma seleção que já mudou", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");
        let answerFirst: (response: Response) => void = () => undefined;
        const first = new Promise<Response>((resolve) => { answerFirst = resolve; });
        fake.respondWith(() => (fake.fetched.length === 1 ? first : Promise.resolve(Response.json({ kind: "no-expression" }))));
        const refresh = startPane(fake.host, container);
        await vi.waitFor(() => expect(fake.fetched).toHaveLength(1));

        await refresh();
        answerFirst(Response.json({ kind: "traced", origins: ORIGINS }));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(fake.fetched).toHaveLength(2);
        expect(container.textContent).toBe("This element shows no value from the code.");
    });

    test("abre o arquivo na aba Sources pela URL que o Vite serve", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");
        await startPane(fake.host, container)();

        container.querySelector<HTMLButtonElement>(".location")?.click();

        expect(fake.opened).toEqual([{ url: `${ORIGIN}/src/Preco.tsx`, location: { file: "src/Preco.tsx", line: 4, column: 33 } }]);
    });

    test("abre o arquivo no editor pelo middleware do Vite", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");
        await startPane(fake.host, container)();

        container.querySelector<HTMLButtonElement>(".editor")?.click();

        expect(fake.fetched.at(-1)).toBe(`${ORIGIN}/__open-in-editor?file=src%2FPreco.tsx%3A4%3A33`);
    });

    test("numa página que o DevTools não deixa avaliar, não há seleção", async () => {
        const fake = fakeHost();
        const container = document.createElement("main");
        const host = { ...fake.host, evaluate: () => Promise.reject(new Error("chrome://")) };

        await startPane(host, container)();

        expect(container.textContent).toBe("Select an element rendered from your project's JSX.");
    });
});
