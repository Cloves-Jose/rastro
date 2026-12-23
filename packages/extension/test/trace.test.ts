import { describe, expect, test } from "vitest";
import { traceSelection, type Fetch } from "../src/trace.js";
import { ORIGINS } from "./support/origins.js";

const ORIGIN = "http://localhost:5173";
const SELECTION = { origin: ORIGIN, source: "src/Preco.tsx:4:33", ancestor: false };

function answering(status: number, body: unknown): Fetch & { readonly urls: string[] } {
    const urls: string[] = [];
    const fetch = (url: string) => {
        urls.push(url);
        return Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
    };
    return Object.assign(fetch, { urls });
}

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
