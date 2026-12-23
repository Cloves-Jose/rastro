import { describe, expect, test } from "vitest";
import { formatSource, parseSource } from "../src/protocol.js";

describe("a posição no atributo", () => {
    test("é arquivo, linha e coluna separados por dois-pontos", () => {
        expect(formatSource({ file: "src/App.tsx", line: 12, column: 5 })).toBe("src/App.tsx:12:5");
    });

    test("é lida de volta na mesma posição", () => {
        expect(parseSource("src/App.tsx:12:5")).toEqual({ file: "src/App.tsx", line: 12, column: 5 });
    });

    test("aceita dois-pontos no nome do arquivo, porque linha e coluna são lidas da direita", () => {
        expect(parseSource("src/a:b.tsx:1:2")).toEqual({ file: "src/a:b.tsx", line: 1, column: 2 });
    });

    test("não existe sem linha e coluna inteiras a partir de 1", () => {
        expect(parseSource("src/App.tsx:12")).toBeUndefined();
        expect(parseSource("src/App.tsx:0:5")).toBeUndefined();
        expect(parseSource(":1:1")).toBeUndefined();
        expect(parseSource("src/App.tsx:1:x")).toBeUndefined();
    });
});
