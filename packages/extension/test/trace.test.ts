import type { OriginNode, SourceLocation } from "@rastro/core";
import { describe, expect, test } from "vitest";
import { traceSelection, type Fetch } from "../src/trace.js";
import { ORIGINS } from "./support/origins.js";

const ORIGIN = "http://localhost:5173";
const SELECTION = { origin: ORIGIN, source: "src/Preco.tsx:4:33", ancestor: false, usages: [] };

function answering(status: number, body: unknown): Fetch & { readonly urls: string[] } {
    const urls: string[] = [];
    const fetch = (url: string) => {
        urls.push(url);
        return Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
    };
    return Object.assign(fetch, { urls });
}

/** Um dev server que responde conforme o pedido: o rastro do elemento, ou o do valor que um pai passa a uma prop. */
function serving(answer: (url: URL) => unknown): Fetch & { readonly urls: string[] } {
    const urls: string[] = [];
    const fetch = (url: string) => {
        urls.push(url);
        return Promise.resolve(Response.json(answer(new URL(url))));
    };
    return Object.assign(fetch, { urls });
}

const node = (kind: OriginNode["kind"], name: string, children: readonly OriginNode[] = []): OriginNode => ({ kind, name, children });
const traced = (...origins: readonly OriginNode[]) => ({ kind: "traced", origins });
const PAINEL: SourceLocation = { file: "D:/app/src/Painel.tsx", line: 8, column: 13 };
const LOJA: SourceLocation = { file: "D:/app/src/Loja.tsx", line: 5, column: 9 };

function names(nodes: readonly OriginNode[], depth = 0): string[] {
    return nodes.flatMap((origin) => [`${"  ".repeat(depth)}${origin.kind} ${origin.name}`, ...names(origin.children, depth + 1)]);
}

describe("as props, pelo componente pai", () => {
    const PRECO = traced(node("expression", "{valor}", [node("prop", "valor")]));

    test("cada prop ganha o rastro do valor que o pai passou", async () => {
        const fetch = serving((url) => (url.searchParams.get("prop") === null ? PRECO : traced(node("expression", "{total}", [node("variable", "total")]))));

        const state = await traceSelection({ ...SELECTION, usages: [PAINEL] }, fetch);

        expect(state.kind === "traced" && names(state.origins)).toEqual(["expression {valor}", "  prop valor", "    expression {total}", "      variable total"]);
        expect(fetch.urls[1]).toBe(`${ORIGIN}/__rastro/trace?file=D%3A%2Fapp%2Fsrc%2FPainel.tsx&line=8&column=13&prop=valor`);
    });

    test("as props do pai seguem para o avô", async () => {
        const fetch = serving((url) => {
            const prop = url.searchParams.get("prop");
            if (prop === null) return PRECO;
            if (prop === "valor") return traced(node("expression", "{total}", [node("prop", "total")]));
            return traced(node("expression", "{10}"));
        });

        const state = await traceSelection({ ...SELECTION, usages: [PAINEL, LOJA] }, fetch);

        expect(state.kind === "traced" && names(state.origins)).toEqual(["expression {valor}", "  prop valor", "    expression {total}", "      prop total", "        expression {10}"]);
        expect(new URL(fetch.urls[2] ?? "").searchParams.get("file")).toBe(LOJA.file);
    });

    test("sem a posição do pai, a prop fica como veio, e não há outro pedido", async () => {
        const fetch = serving(() => PRECO);

        const state = await traceSelection(SELECTION, fetch);

        expect(state.kind === "traced" && names(state.origins)).toEqual(["expression {valor}", "  prop valor"]);
        expect(fetch.urls).toHaveLength(1);
    });

    test("se o pai não tem o rastro, a prop fica como veio", async () => {
        const fetch = serving((url) => (url.searchParams.get("prop") === null ? PRECO : { kind: "no-expression" }));

        const state = await traceSelection({ ...SELECTION, usages: [PAINEL] }, fetch);

        expect(state.kind === "traced" && names(state.origins)).toEqual(["expression {valor}", "  prop valor"]);
    });
});

describe("o pedido de rastro", () => {
    test("pergunta ao dev server da página pela posição do elemento", async () => {
        const fetch = answering(200, { kind: "traced", origins: ORIGINS });

        expect(await traceSelection(SELECTION, fetch)).toEqual({ kind: "traced", origin: ORIGIN, ancestor: false, origins: ORIGINS });
        expect(fetch.urls).toEqual([`${ORIGIN}/__rastro/trace?file=src%2FPreco.tsx&line=4&column=33`]);
    });

    test("leva adiante que a posição veio de um ancestral", async () => {
        const state = await traceSelection({ ...SELECTION, ancestor: true }, answering(200, { kind: "traced", origins: ORIGINS }));

        expect(state).toMatchObject({ kind: "traced", ancestor: true });
    });

    test("sem posição, não pergunta", async () => {
        const fetch = answering(200, {});

        expect(await traceSelection({ ...SELECTION, source: null }, fetch)).toEqual({ kind: "problem", problem: "no-source" });
        expect(await traceSelection(undefined, fetch)).toEqual({ kind: "problem", problem: "no-source" });
        expect(fetch.urls).toEqual([]);
    });

    test("numa página fora de localhost, não pergunta", async () => {
        const fetch = answering(200, {});

        expect(await traceSelection({ ...SELECTION, origin: "https://loja.example" }, fetch)).toEqual({ kind: "problem", problem: "not-local" });
        expect(fetch.urls).toEqual([]);
    });

    test("aceita 127.0.0.1 e [::1] como localhost", async () => {
        for (const origin of ["http://127.0.0.1:5173", "http://[::1]:5173"]) {
            expect(await traceSelection({ ...SELECTION, origin }, answering(200, { kind: "no-expression" }))).toMatchObject({ problem: "no-expression" });
        }
    });

    test("as recusas do dev server viram o motivo", async () => {
        expect(await traceSelection(SELECTION, answering(403, { kind: "forbidden" }))).toMatchObject({ problem: "forbidden" });
        expect(await traceSelection(SELECTION, answering(400, { kind: "invalid-request", reason: "invalid-line" }))).toMatchObject({ problem: "invalid-request" });
        expect(await traceSelection(SELECTION, answering(200, { kind: "file-not-found", file: "x" }))).toMatchObject({ problem: "file-not-found" });
    });

    test("um servidor sem o plugin, ou nenhum servidor, é como não ter resposta", async () => {
        const offline: Fetch = () => Promise.reject(new TypeError("Failed to fetch"));

        expect(await traceSelection(SELECTION, answering(200, "<!doctype html>"))).toMatchObject({ problem: "unreachable" });
        expect(await traceSelection(SELECTION, answering(200, [1, 2]))).toMatchObject({ problem: "unreachable" });
        expect(await traceSelection(SELECTION, offline)).toMatchObject({ problem: "unreachable" });
    });
});
