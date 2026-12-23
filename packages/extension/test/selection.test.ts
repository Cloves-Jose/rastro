// @vitest-environment happy-dom
import { beforeEach, describe, expect, test } from "vitest";
import { readSelection, SELECTION_SCRIPT } from "../src/selection.js";

// O DevTools avalia o script com `$0` no escopo; aqui ele vira um parâmetro.
function select(node: Node | null): unknown {
    return new Function("$0", `return ${SELECTION_SCRIPT};`)(node) as unknown;
}

describe("o elemento selecionado", () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <section data-rastro-source="src/App.tsx:1:1">
                <p data-rastro-source="src/App.tsx:2:5">Total: <b>10</b></p>
                <span class="biblioteca"><i>ícone</i></span>
            </section>
            <footer>fora do app</footer>`;
    });

    const find = (selector: string): Element => document.querySelector(selector) as Element;

    test("dá a posição que o plugin marcou nele e a origem da página", () => {
        expect(select(find("p"))).toEqual({ origin: location.origin, source: "src/App.tsx:2:5", ancestor: false });
    });

    test("um nó de texto vale pelo elemento pai", () => {
        expect(select(find("p").firstChild)).toMatchObject({ source: "src/App.tsx:2:5", ancestor: false });
    });

    test("um elemento sem posição, como o de uma biblioteca, vale pelo ancestral mais próximo", () => {
        expect(select(find("i"))).toMatchObject({ source: "src/App.tsx:1:1", ancestor: true });
        expect(select(find("b"))).toMatchObject({ source: "src/App.tsx:2:5", ancestor: true });
    });

    test("fora do JSX do projeto não há posição", () => {
        expect(select(find("footer"))).toMatchObject({ source: null, ancestor: false });
        expect(select(null)).toMatchObject({ source: null });
    });

    test("o resultado é conferido antes de ser usado", () => {
        expect(readSelection(select(find("p")))).toEqual({ origin: location.origin, source: "src/App.tsx:2:5", ancestor: false });
        expect(readSelection({ origin: 1, source: null, ancestor: false })).toBeUndefined();
        expect(readSelection("texto")).toBeUndefined();
    });
});
