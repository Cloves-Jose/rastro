import { transformWithOxc } from "vite";
import { describe, expect, test } from "vitest";
import { markJsx, type Marked } from "../src/mark.js";
import { compileJsx } from "./support/compile.js";

const FILE = "/projeto/src/App.tsx";

async function mark(code: string, fileName = FILE): Promise<Marked | undefined> {
    return markJsx({ code: await compileJsx(code, fileName), fileName, relativePath: "src/App.tsx" });
}

// O atributo como fica no objeto de props que o compilador passa ao `jsxDEV`.
const attribute = (position: string): string => `"data-rastro-source": "src/App.tsx:${position}"`;

describe("a marcação do JSX", () => {
    test("cada elemento HTML recebe a posição da sua tag", async () => {
        const marked = await mark("export const App = () => (\n    <p>\n        <b>{nome}</b>\n    </p>\n);");

        expect(marked?.code).toContain(attribute("2:5"));
        expect(marked?.code).toContain(attribute("3:9"));
    });

    test("depois de outro elemento HTML na mesma linha, a coluna continua a do código original", async () => {
        expect((await mark("export const x = <section><p /></section>;"))?.code).toContain(attribute("1:27"));
    });

    test("elementos sem props também são marcados", async () => {
        expect((await mark("export const x = <input />;"))?.code).toContain(`("input", { ${attribute("1:18")},}`);
    });

    test("o atributo vem antes das outras props, para que um spread do código possa substituí-lo", async () => {
        expect((await mark("export const x = <div {...props} id=\"a\" />;"))?.code).toMatch(/\("div", \{ "data-rastro-source": "src\/App\.tsx:1:18",\s*\.\.\.props/);
    });

    test("componentes, fragmentos e tags com ponto ficam como estão", async () => {
        expect(await mark("export const x = <><Botao /><ui.Painel /></>;")).toBeUndefined();
    });

    test("conta as colunas como o editor, inclusive depois de caracteres acentuados", async () => {
        expect((await mark("export const ação = <p>{ação}</p>;"))?.code).toContain(attribute("1:21"));
    });

    test("devolve o source map da mudança", async () => {
        expect((await mark("export const x = <p />;"))?.map.sources).toEqual([FILE]);
    });

    test("um arquivo .jsx também é lido", async () => {
        expect((await mark("export const x = <p>{a}</p>;", "/projeto/src/App.jsx"))?.code).toContain(attribute("1:18"));
    });

    // Sem a posição que o compilador passa ao `jsxDEV`, não há o que marcar.
    test("o JSX clássico, que não leva a posição, fica como está", async () => {
        const classic = await transformWithOxc("export const x = <p />;", FILE, { jsx: { runtime: "classic" } });

        expect(markJsx({ code: classic.code, fileName: FILE, relativePath: "src/App.tsx" })).toBeUndefined();
    });
});
