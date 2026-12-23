// @vitest-environment happy-dom
import type { SourceLocation } from "@rastro/core";
import { describe, expect, test } from "vitest";
import { renderPane, type PaneActions } from "../src/view.js";
import { LOCATION, ORIGINS } from "./support/origins.js";
import { translate } from "./support/translate.js";

const ORIGIN = "http://localhost:5173";

interface Opened {
    readonly where: "sources" | "editor";
    readonly origin: string;
    readonly location: SourceLocation;
}

function actions(): PaneActions & { readonly opened: Opened[] } {
    const opened: Opened[] = [];
    return {
        translate,
        openInSources: (origin, location) => opened.push({ where: "sources", origin, location }),
        openInEditor: (origin, location) => opened.push({ where: "editor", origin, location }),
        opened,
    };
}

function rows(root: HTMLElement): string[] {
    return [...root.querySelectorAll(".row")].map((row) => {
        const depth = (row.closest("li")?.parentElement?.closest("li") ? 1 : 0);
        const parts = [...row.children].filter((child) => !child.classList.contains("editor")).map((child) => child.textContent);
        return `${"  ".repeat(depth)}${parts.join(" | ")}`;
    });
}

describe("a barra com um rastro", () => {
    const traced = { kind: "traced", origin: ORIGIN, ancestor: false, origins: ORIGINS } as const;

    test("mostra cada passo com o tipo, o nome e o arquivo, aninhado sob quem o consome", () => {
        expect(rows(renderPane(traced, actions()))).toEqual([
            "expression | {formatarPreco(total)} | src/Preco.tsx:4",
            "  function | formatarPreco() | src/preco.ts:1",
            "  prop | total | set by the parent component | src/Preco.tsx:3",
            "  package | format | date-fns",
            "  function | contar() | recursion | src/contar.ts:1",
        ]);
    });

    test("o arquivo abre a posição na aba Sources", () => {
        const pane = actions();
        const root = renderPane(traced, pane);

        root.querySelector<HTMLButtonElement>(".location")?.click();

        expect(pane.opened).toEqual([{ where: "sources", origin: ORIGIN, location: LOCATION }]);
    });

    test("o botão ao lado abre a posição no editor", () => {
        const pane = actions();
        const root = renderPane(traced, pane);

        root.querySelector<HTMLButtonElement>(".editor")?.click();

        expect(pane.opened).toEqual([{ where: "editor", origin: ORIGIN, location: LOCATION }]);
        expect(root.querySelector(".editor")?.getAttribute("aria-label")).toBe("Open in editor");
    });

    test("avisa quando a posição veio de um ancestral", () => {
        const root = renderPane({ ...traced, ancestor: true }, actions());

        expect(root.querySelector(".note")?.textContent).toBe("This element has no position of its own; showing the nearest one from your code.");
    });

    test("sem o aviso quando a posição é do próprio elemento", () => {
        expect(renderPane(traced, actions()).querySelector(".note")).toBeNull();
    });
});

describe("a barra sem um rastro", () => {
    test("explica o motivo", () => {
        expect(renderPane({ kind: "problem", problem: "not-local" }, actions()).textContent).toBe("Rastro only works with a dev server on localhost.");
        expect(renderPane({ kind: "problem", problem: "unreachable" }, actions()).textContent).toBe("The dev server did not answer. Is the Rastro plugin installed?");
    });

    test("mostra que está rastreando enquanto espera o dev server", () => {
        expect(renderPane({ kind: "loading" }, actions()).textContent).toBe("Tracing…");
    });
});
