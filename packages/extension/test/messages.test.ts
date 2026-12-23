import { describe, expect, test } from "vitest";
import { LOCALES } from "./support/translate.js";

describe("os textos da barra", () => {
    test("o português tem os mesmos textos que o inglês", () => {
        expect(Object.keys(LOCALES["pt_BR"] ?? {}).sort()).toEqual(Object.keys(LOCALES["en"] ?? {}).sort());
    });
});
