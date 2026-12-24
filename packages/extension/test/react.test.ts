// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import type { SourceLocation } from "@rastro/core";
import rastro from "@rastro/unplugin/vite";
import { act, createElement, type ComponentType, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { createServer, type InlineConfig, type Plugin, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readSelection, SELECTION_SCRIPT } from "../src/selection.js";

const ROOT = path.join(import.meta.dirname, "fixtures", "app");
const LOJA = path.join(ROOT, "src", "loja.tsx");

const JSX_DEV_RUNTIME = "react/jsx-dev-runtime";

/**
 * O React roda aqui pelo SSR do Vite, que não passa pelos plugins os imports que deixa para o Node: o runtime
 * do Rastro só seria usado no navegador. O alias faz o import do JSX passar pelo plugin; o runtime do Rastro,
 * por sua vez, recebe o React pelo `require` do Node, a mesma cópia que o teste usa para renderizar.
 */
const REACT_FROM_NODE = "\0react-do-node";

function ssrConfig(): InlineConfig {
    const reactFromNode: Plugin = {
        name: "react-do-node",
        enforce: "pre",
        resolveId: (id, importer) => (id === JSX_DEV_RUNTIME && importer?.startsWith("\0rastro:") ? REACT_FROM_NODE : null),
        load: (id) => (id === REACT_FROM_NODE ? `import { createRequire } from "node:module";
export default createRequire(${JSON.stringify(`${ROOT}/`)})("${JSX_DEV_RUNTIME}");` : null),
    };
    return {
        root: ROOT,
        configFile: false,
        logLevel: "silent",
        plugins: [reactFromNode, rastro()],
        resolve: { alias: [{ find: /^react\/jsx-dev-runtime$/, replacement: JSX_DEV_RUNTIME }] },
        server: { middlewareMode: true, ws: false },
    };
}

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

// O React de verdade, com o runtime do JSX que o plugin troca: as fibers são as que a página teria.
describe("os componentes acima do elemento selecionado", () => {
    let server: ViteDevServer;

    beforeAll(async () => {
        server = await createServer(ssrConfig());
        const { Loja } = await loja(server);
        await renderAll([createElement(Loja)]);
    });
    afterAll(() => server.close());

    test("cada um vem com a posição em que o pai o criou, do mais próximo ao mais distante", () => {
        expect(usagesOf(".preco")).toEqual([usage("<Preco valor"), usage("<Painel total")]);
    });

    test("um componente no memo também", () => {
        expect(usagesOf(".linha")).toEqual([usage("<Linha nome")]);
    });

    test("um componente no forwardRef também", () => {
        expect(usagesOf(".campo")).toEqual([usage("<Campo rotulo")]);
    });

    test("a cadeia para no componente que não veio do JSX do projeto", () => {
        expect(usagesOf("main")).toEqual([]);
    });
});

// O React alterna entre duas cópias de cada fiber; a que o elemento do DOM guarda pode ser a do render anterior.
describe("depois de um novo render", () => {
    let server: ViteDevServer;

    beforeAll(async () => {
        server = await createServer(ssrConfig());
        const { Troca } = await loja(server);
        await renderAll([createElement(Troca, { segunda: false }), createElement(Troca, { segunda: true })]);
    });
    afterAll(() => server.close());

    test("a posição é a do render atual", () => {
        expect(usagesOf(".selo")).toEqual([usage('<Selo texto="segunda"')]);
    });
});

interface Loja {
    readonly Loja: ComponentType;
    readonly Troca: ComponentType<{ segunda: boolean }>;
}

async function loja(server: ViteDevServer): Promise<Loja> {
    return await server.ssrLoadModule("/src/loja.tsx") as Loja;
}

/** Renderiza cada elemento na mesma raiz, um commit por vez, como os renders sucessivos de uma página. */
async function renderAll(elements: readonly ReactElement[]): Promise<void> {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const root = createRoot(document.body.appendChild(document.createElement("div")));
    for (const element of elements) await act(() => root.render(element));
}

function usagesOf(selector: string): readonly SourceLocation[] | undefined {
    const selected = document.querySelector(selector);
    return readSelection(new Function("$0", `return ${SELECTION_SCRIPT};`)(selected) as unknown)?.usages;
}

/**
 * A posição de um trecho da loja, como o compilador a passa ao `jsxDEV`: o caminho absoluto, com barras normais.
 * Cada componente está no começo da linha, onde a marcação dos elementos HTML não desloca a coluna; o deslocamento
 * é desfeito pelo plugin, que é quem o causa.
 */
function usage(snippet: string): SourceLocation {
    const text = readFileSync(LOJA, "utf8").replaceAll("\r\n", "\n");
    const before = text.slice(0, text.indexOf(snippet)).split("\n");
    return { file: LOJA.replaceAll("\\", "/"), line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
}
