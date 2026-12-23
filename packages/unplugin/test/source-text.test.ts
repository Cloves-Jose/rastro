import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const SOURCE = path.join(import.meta.dirname, "..", "src");

// UTF-8 lido como Windows-1252 e gravado de novo: "ç" vira "Ã§", "ã" vira "Ã£", "—" vira "â€”". Um "Ã" seguido
// de um desses caracteres não acontece em português; "NÃO", em maiúsculas, continua valendo.
const MOJIBAKE = /Ã[\u00a0-\u00bf\u0152-\u0192\u02c6\u02dc\u2013-\u2122]|â€/u;

describe("o texto do código-fonte", () => {
    test.each(readdirSync(SOURCE).filter((file) => file.endsWith(".ts")))("%s não tem acentos corrompidos", (file) => {
        const corrupted = readFileSync(path.join(SOURCE, file), "utf8")
            .split("\n")
            .flatMap((line, index) => (MOJIBAKE.test(line) ? [`${index + 1}: ${line.trim()}`] : []));

        expect(corrupted).toEqual([]);
    });

    test("a verificação reconhece o texto corrompido, e não o português em maiúsculas", () => {
        expect(MOJIBAKE.test("transformaÃ§Ã£o")).toBe(true);
        expect(MOJIBAKE.test("NÃO MUDA")).toBe(false);
    });
});
