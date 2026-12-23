import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { createAnalyzer } from "../src/index.js";
import { LOJA } from "./support/loja.js";
import { lines, positionOf, render, traceAt, traceAtPosition } from "./support/trace.js";

const RESUMO = "src/ResumoPedido.tsx";

describe("o rastro de um valor", () => {
    test("segue uma chamada importada até as funções que ela consome, em vários arquivos", () => {
        expect(render(traceAt(LOJA, RESUMO, "{formatBRL"))).toBe(lines(
            "expression {formatBRL(total)} @src/ResumoPedido.tsx:10",
            "  function formatBRL() @src/moeda.ts:1",
            "  variable total @src/ResumoPedido.tsx:6",
            "    function calcularTotal() @src/pedido.ts:9",
            "      function aplicarDesconto() @src/desconto.ts:1",
            "      function somarItens() @src/pedido.ts:5",
            "    prop itens @src/ResumoPedido.tsx:5",
        ));
    });

    test("devolve a posição de cada passo com linha e coluna contadas a partir de 1", () => {
        const result = traceAt(LOJA, RESUMO, "{formatBRL");

        expect(result.kind === "traced" && result.origins[0]?.location).toEqual({ file: RESUMO, line: 10, column: 16 });
    });
});

describe("o ponto clicado", () => {
    test("no meio da expressão vale a expressão inteira", () => {
        expect(render(traceAt(LOJA, RESUMO, "(total)}"))).toBe(render(traceAt(LOJA, RESUMO, "{formatBRL")));
    });

    test("na tag de um elemento valem as expressões que ele mostra", () => {
        expect(render(traceAt(LOJA, RESUMO, "<h2>"))).toBe(lines(
            "expression {cliente} @src/ResumoPedido.tsx:9",
            "  prop cliente @src/ResumoPedido.tsx:5",
        ));
    });

    test("num elemento com várias expressões, cada uma tem o seu rastro", () => {
        expect(render(traceAt(LOJA, RESUMO, "<footer>"))).toBe(lines(
            "expression {cliente} @src/ResumoPedido.tsx:12",
            "  prop cliente @src/ResumoPedido.tsx:5",
            "expression {itens.length} @src/ResumoPedido.tsx:12",
            "  prop itens @src/ResumoPedido.tsx:5",
        ));
    });

    test("num elemento sem texto, valem os atributos", () => {
        expect(render(traceAt(LOJA, RESUMO, "<Etiqueta"))).toBe(lines(
            "expression {cliente} @src/ResumoPedido.tsx:11",
            "  prop cliente @src/ResumoPedido.tsx:5",
            "expression {total} @src/ResumoPedido.tsx:11",
            "  variable total @src/ResumoPedido.tsx:6",
            "    function calcularTotal() @src/pedido.ts:9",
            "      function aplicarDesconto() @src/desconto.ts:1",
            "      function somarItens() @src/pedido.ts:5",
            "    prop itens @src/ResumoPedido.tsx:5",
        ));
    });

    test("as props são do componente em volta do JSX clicado", () => {
        expect(render(traceAt(LOJA, RESUMO, "<small>"))).toBe(lines(
            "expression {texto} @src/ResumoPedido.tsx:18",
            "  prop texto @src/ResumoPedido.tsx:17",
        ));
    });

    test("um elemento sem nenhuma expressão não tem rastro", () => {
        expect(render(traceAt(LOJA, RESUMO, "<section>"))).toBe("no-expression");
    });

    test("fora do JSX não há rastro", () => {
        expect(render(traceAt(LOJA, RESUMO, "import { useMemo }"))).toBe("no-expression");
    });
});

describe("os erros de entrada", () => {
    const analyzer = () => createAnalyzer({ root: tmpdir() });

    test("um arquivo que não existe", () => {
        expect(analyzer().trace({ file: "nao-existe.tsx", line: 1, column: 1 })).toEqual({ kind: "file-not-found", file: "nao-existe.tsx" });
    });

    test("uma linha depois do fim do arquivo", () => {
        const position = { ...positionOf(LOJA, RESUMO, "<h2>"), line: 99 };

        expect(traceAtPosition(LOJA, position).kind).toBe("position-outside-file");
    });

    test("uma coluna depois do fim da linha", () => {
        const position = { ...positionOf(LOJA, RESUMO, "<h2>"), column: 200 };

        expect(traceAtPosition(LOJA, position).kind).toBe("position-outside-file");
    });

    test("uma coluna antes do começo da linha", () => {
        const position = { ...positionOf(LOJA, RESUMO, "<h2>"), column: 0 };

        expect(traceAtPosition(LOJA, position).kind).toBe("position-outside-file");
    });
});

describe("um projeto em disco", () => {
    const fixture = fileURLToPath(new URL("./fixtures/loja", import.meta.url));

    test("lê o tsconfig do projeto e devolve caminhos relativos à raiz", () => {
        const analyzer = createAnalyzer({ root: fixture, tsConfigFilePath: path.join(fixture, "tsconfig.json") });

        expect(render(analyzer.trace({ file: "src/Total.tsx", line: 4, column: 13 }))).toBe(lines(
            "expression {formatar(total)} @src/Total.tsx:4",
            "  function formatar() @src/formatar.ts:1",
            "  prop total @src/Total.tsx:3",
        ));
    });

    test("aceita o caminho absoluto do arquivo", () => {
        const analyzer = createAnalyzer({ root: fixture });

        expect(analyzer.trace({ file: path.join(fixture, "src", "Total.tsx"), line: 4, column: 13 }).kind).toBe("traced");
    });

    test("relê o arquivo a cada rastro, porque o dev continua editando", () => {
        const root = mkdtempSync(path.join(tmpdir(), "rastro-"));
        const file = path.join(root, "Saudacao.tsx");
        const analyzer = createAnalyzer({ root });
        writeFileSync(file, "const nome = 'Ana';\nexport const Saudacao = () => <p>{nome}</p>;\n");
        analyzer.trace({ file: "Saudacao.tsx", line: 2, column: 33 });

        writeFileSync(file, "const apelido = 'Ana';\nexport const Saudacao = () => <p>{apelido}</p>;\n");

        expect(render(analyzer.trace({ file: "Saudacao.tsx", line: 2, column: 33 }))).toBe(lines(
            "expression {apelido} @Saudacao.tsx:2",
            "  variable apelido @Saudacao.tsx:1",
        ));
    });

    test("relê um arquivo importado depois que ele é invalidado", () => {
        const root = mkdtempSync(path.join(tmpdir(), "rastro-"));
        const helper = path.join(root, "nome.ts");
        writeFileSync(path.join(root, "Saudacao.tsx"), "import { nome } from './nome';\nexport const Saudacao = () => <p>{nome()}</p>;\n");
        writeFileSync(helper, "export function nome() { return 'Ana'; }\n");
        const analyzer = createAnalyzer({ root });
        analyzer.trace({ file: "Saudacao.tsx", line: 2, column: 33 });

        writeFileSync(helper, "export function apelido() { return 'Ana'; }\nexport function nome() { return apelido(); }\n");
        analyzer.invalidate("nome.ts");

        expect(render(analyzer.trace({ file: "Saudacao.tsx", line: 2, column: 33 }))).toBe(lines(
            "expression {nome()} @Saudacao.tsx:2",
            "  function nome() @nome.ts:2",
            "    function apelido() @nome.ts:1",
        ));
    });

    test("invalidar um arquivo que o rastro nunca leu não muda nada", () => {
        const analyzer = createAnalyzer({ root: fixture });

        analyzer.invalidate("src/nao-existe.ts");

        expect(analyzer.trace({ file: "src/nao-existe.tsx", line: 1, column: 1 }).kind).toBe("file-not-found");
    });
});
