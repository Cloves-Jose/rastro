import { describe, expect, test } from "vitest";
import { relativeToRoot } from "../src/paths.js";

describe("o caminho relativo à raiz", () => {
    test("de um caminho relativo", () => {
        expect(relativeToRoot("/projeto", "src/App.tsx")).toBe("src/App.tsx");
    });

    test("de um caminho absoluto do Windows, com a letra do drive em outra caixa", () => {
        expect(relativeToRoot("D:/projeto", "d:\\projeto\\src\\App.tsx")).toBe("src/App.tsx");
    });

    test("não existe para um arquivo fora da raiz", () => {
        expect(relativeToRoot("/projeto", "../segredo.ts")).toBeUndefined();
        expect(relativeToRoot("/projeto", "src/../../segredo.ts")).toBeUndefined();
        expect(relativeToRoot("/projeto", "/projeto-irmao/App.tsx")).toBeUndefined();
        expect(relativeToRoot("D:/projeto", "C:/projeto/App.tsx")).toBeUndefined();
    });
});
