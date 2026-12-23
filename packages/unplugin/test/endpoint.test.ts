import { createServer, type Server } from "node:http";
import type { SourceLocation } from "@rastro/core";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createTraceMiddleware, isLocalRequest, parseTraceQuery } from "../src/endpoint.js";
import { get, traceUrl, withProp } from "./support/http.js";

const ROOT = "/projeto";

function query(params: Record<string, string>) {
    return parseTraceQuery(new URLSearchParams(params), ROOT);
}

describe("o pedido de rastro", () => {
    test("leva o arquivo relativo à raiz, a linha e a coluna", () => {
        expect(query({ file: "src/App.tsx", line: "12", column: "5" })).toEqual({
            kind: "position",
            position: { file: "src/App.tsx", line: 12, column: 5 },
        });
    });

    test("aceita o caminho absoluto de um arquivo dentro da raiz", () => {
        expect(query({ file: "/projeto/src/App.tsx", line: "1", column: "1" })).toMatchObject({ position: { file: "src/App.tsx" } });
    });

    test("sem o arquivo é inválido", () => {
        expect(query({ line: "1", column: "1" })).toEqual({ kind: "invalid-request", reason: "missing-file" });
    });

    test("linha e coluna precisam ser inteiros a partir de 1", () => {
        expect(query({ file: "a.tsx", line: "0", column: "1" })).toEqual({ kind: "invalid-request", reason: "invalid-line" });
        expect(query({ file: "a.tsx", line: "1.5", column: "1" })).toEqual({ kind: "invalid-request", reason: "invalid-line" });
        expect(query({ file: "a.tsx", line: "1", column: "x" })).toEqual({ kind: "invalid-request", reason: "invalid-column" });
    });

    test("com uma prop, pede o valor que o elemento nessa posição passa a ela", () => {
        expect(query({ file: "src/App.tsx", line: "12", column: "5", prop: "valor" })).toEqual({
            kind: "position",
            position: { file: "src/App.tsx", line: 12, column: 5 },
            prop: "valor",
        });
    });

    test("uma prop sem nome é inválida", () => {
        expect(query({ file: "src/App.tsx", line: "1", column: "1", prop: "" })).toEqual({ kind: "invalid-request", reason: "missing-prop" });
    });

    test("um arquivo fora da raiz é recusado", () => {
        expect(query({ file: "../../etc/passwd", line: "1", column: "1" })).toEqual({ kind: "invalid-request", reason: "file-outside-root" });
    });
});

describe("quem pode pedir", () => {
    test("a própria máquina, por IPv4 ou IPv6", () => {
        expect(isLocalRequest({ remoteAddress: "127.0.0.1", host: "localhost:5173" })).toBe(true);
        expect(isLocalRequest({ remoteAddress: "::1", host: "[::1]:5173" })).toBe(true);
        expect(isLocalRequest({ remoteAddress: "::ffff:127.0.0.1", host: "127.0.0.1:5173" })).toBe(true);
    });

    test("não outra máquina da rede", () => {
        expect(isLocalRequest({ remoteAddress: "192.168.0.10", host: "localhost:5173" })).toBe(false);
    });

    test("não um Host de fora, mesmo vindo da própria máquina (DNS rebinding)", () => {
        expect(isLocalRequest({ remoteAddress: "127.0.0.1", host: "ataque.example:5173" })).toBe(false);
        expect(isLocalRequest({ remoteAddress: "127.0.0.1", host: undefined })).toBe(false);
    });
});

describe("o endpoint num servidor", () => {
    const received: SourceLocation[] = [];
    const tracer = {
        root: () => ROOT,
        trace: (position: SourceLocation) => {
            received.push(position);
            return { kind: "no-expression", position } as const;
        },
        traceProp: (usage: SourceLocation, prop: string) => ({ kind: "file-not-found", file: `${usage.file}#${prop}` }) as const,
    };
    const middleware = createTraceMiddleware(tracer);
    const server: Server = createServer((request, response) => middleware(request, response, () => response.end("próximo")));

    beforeAll(() => new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve)));
    afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

    test("responde com o resultado do rastro em JSON", async () => {
        const reply = await get(server, traceUrl("src/App.tsx", 3, 7));

        expect(reply).toEqual({ status: 200, body: { kind: "no-expression", position: { file: "src/App.tsx", line: 3, column: 7 } } });
    });

    test("com uma prop, responde com o rastro do valor que o pai passa", async () => {
        const reply = await get(server, withProp(traceUrl("src/App.tsx", 3, 7), "valor"));

        expect(reply).toEqual({ status: 200, body: { kind: "file-not-found", file: "src/App.tsx#valor" } });
    });

    test("responde 400 a um pedido inválido, sem chamar o rastro", async () => {
        received.length = 0;
        const reply = await get(server, "/__rastro/trace?file=src/App.tsx");

        expect(reply).toEqual({ status: 400, body: { kind: "invalid-request", reason: "invalid-line" } });
        expect(received).toEqual([]);
    });

    test("responde 403 a um Host de fora", async () => {
        const reply = await get(server, traceUrl("src/App.tsx", 3, 7), "ataque.example");

        expect(reply).toEqual({ status: 403, body: { kind: "forbidden" } });
    });

    test("passa adiante os outros caminhos", async () => {
        expect(await get(server, "/src/App.tsx")).toEqual({ status: 200, body: "próximo" });
    });
});
