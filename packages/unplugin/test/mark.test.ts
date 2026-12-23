import { describe, expect, test } from "vitest";
import { markJsx, originalPosition } from "../src/mark.js";

function mark(code: string): string | undefined {
    return markJsx({ code, fileName: "/projeto/src/App.tsx", relativePath: "src/App.tsx" })?.code;
}

describe("a posição no código marcado, de volta ao original", () => {
    const code = "const x = (\n    <section><Preco valor={1} /><p><Botao /></p></section>\n);";
    const input = { code, fileName: "/projeto/src/App.tsx", relativePath: "src/App.tsx" };
    // Onde o compilador do JSX, que recebe o código marcado, vê cada tag.
    const markedColumn = (tag: string): number => (mark(code) ?? "").split("\n")[1]?.indexOf(tag) ?? -1;

    test("desconta o atributo de cada elemento HTML que vem antes na linha", () => {
        expect(originalPosition(input, { file: "src/App.tsx", line: 2, column: markedColumn("<Preco") + 1 })).toEqual({ file: "src/App.tsx", line: 2, column: 14 });
        expect(originalPosition(input, { file: "src/App.tsx", line: 2, column: markedColumn("<Botao") + 1 })).toEqual({ file: "src/App.tsx", line: 2, column: 36 });
    });

    test("numa linha sem elementos HTML antes, a posição já é a original", () => {
        expect(originalPosition(input, { file: "src/App.tsx", line: 2, column: 5 })).toEqual({ file: "src/App.tsx", line: 2, column: 5 });
        expect(originalPosition(input, { file: "src/App.tsx", line: 1, column: 7 })).toEqual({ file: "src/App.tsx", line: 1, column: 7 });
    });
});

describe("a marcação do JSX", () => {
    test("cada elemento HTML recebe a posição da sua tag", () => {
        expect(mark("const App = () => (\n    <p>\n        <b>{nome}</b>\n    </p>\n);")).toBe(
            "const App = () => (\n    <p data-rastro-source={\"src/App.tsx:2:5\"}>\n"
            + "        <b data-rastro-source={\"src/App.tsx:3:9\"}>{nome}</b>\n    </p>\n);",
        );
    });

    test("elementos sem filhos também são marcados", () => {
        expect(mark("const x = <input value={nome} />;")).toBe("const x = <input data-rastro-source={\"src/App.tsx:1:11\"} value={nome} />;");
    });

    test("o atributo vem antes dos outros, para que um spread do código possa substituí-lo", () => {
        expect(mark("const x = <div {...props} />;")).toBe("const x = <div data-rastro-source={\"src/App.tsx:1:11\"} {...props} />;");
    });

    test("componentes, fragmentos e tags com ponto ficam como estão", () => {
        const code = "const x = <><Botao /><ui.Painel /></>;";

        expect(mark(code)).toBeUndefined();
    });

    test("conta as colunas como o editor, inclusive depois de caracteres acentuados", () => {
        expect(mark("const ação = <p>{ação}</p>;")).toBe("const ação = <p data-rastro-source={\"src/App.tsx:1:14\"}>{ação}</p>;");
    });

    test("devolve o source map da mudança", () => {
        const marked = markJsx({ code: "const x = <p />;", fileName: "/projeto/src/App.tsx", relativePath: "src/App.tsx" });

        expect(marked?.map.sources).toEqual(["/projeto/src/App.tsx"]);
    });

    test("um arquivo .jsx também é lido", () => {
        const marked = markJsx({ code: "export const x = <p>{a}</p>;", fileName: "/projeto/src/App.jsx", relativePath: "src/App.jsx" });

        expect(marked?.code).toContain("src/App.jsx:1:18");
    });
});
