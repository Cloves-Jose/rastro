import { describe, expect, test } from "vitest";
import { markJsx } from "../src/mark.js";

function mark(code: string): string | undefined {
    return markJsx({ code, fileName: "/projeto/src/App.tsx", relativePath: "src/App.tsx" })?.code;
}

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
