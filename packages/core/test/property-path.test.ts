import { describe, expect, test } from "vitest";
import { lines, render, traceAt } from "./support/trace.js";

const APP = "src/App.tsx";
const HOOK = "src/use-carrinho.ts";

function trace(source: string, snippet: string): string {
    return render(traceAt({ [APP]: source }, APP, snippet));
}

const CARRINHO = `function contar(itens: number[]) { return itens.length; }
function registrar() {}
export function useCarrinho() {
    const itens = [1, 2];
    registrar();
    return { itens, total: contar(itens), vazio: itens.length === 0 };
}
`;

describe("a propriedade lida do retorno de uma função do projeto", () => {
    test("desestruturada, traz só o valor da propriedade", () => {
        const source = `${CARRINHO}export function App() {
    const { total } = useCarrinho();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:10",
            "  variable total @src/App.tsx:9",
            "    function useCarrinho() @src/App.tsx:3",
            "      function contar() @src/App.tsx:1",
            "      variable itens @src/App.tsx:4",
        ));
    });

    test("abreviada no objeto devolvido, segue o nome", () => {
        const source = `${CARRINHO}export function App() {
    const { itens } = useCarrinho();
    return <p>{itens}</p>;
}
`;

        expect(trace(source, "{itens}")).toBe(lines(
            "expression {itens} @src/App.tsx:10",
            "  variable itens @src/App.tsx:9",
            "    function useCarrinho() @src/App.tsx:3",
            "      variable itens @src/App.tsx:4",
        ));
    });

    test("renomeada, segue o nome da propriedade", () => {
        const source = `${CARRINHO}export function App() {
    const { total: quantidade } = useCarrinho();
    return <p>{quantidade}</p>;
}
`;

        expect(trace(source, "{quantidade}")).toBe(lines(
            "expression {quantidade} @src/App.tsx:10",
            "  variable quantidade @src/App.tsx:9",
            "    function useCarrinho() @src/App.tsx:3",
            "      function contar() @src/App.tsx:1",
            "      variable itens @src/App.tsx:4",
        ));
    });

    test("lida por ponto, dá o mesmo rastro", () => {
        const source = `${CARRINHO}export function App() {
    const carrinho = useCarrinho();
    return <p>{carrinho.total}</p>;
}
`;

        expect(trace(source, "{carrinho")).toBe(lines(
            "expression {carrinho.total} @src/App.tsx:10",
            "  variable carrinho @src/App.tsx:9",
            "    function useCarrinho() @src/App.tsx:3",
            "      function contar() @src/App.tsx:1",
            "      variable itens @src/App.tsx:4",
        ));
    });

    test("lida direto da chamada, também", () => {
        const source = `${CARRINHO}export function App() {
    return <p>{useCarrinho().total}</p>;
}
`;

        expect(trace(source, "{useCarrinho")).toBe(lines(
            "expression {useCarrinho().total} @src/App.tsx:9",
            "  function useCarrinho() @src/App.tsx:3",
            "    function contar() @src/App.tsx:1",
            "    variable itens @src/App.tsx:4",
        ));
    });

    test("importada de outro arquivo", () => {
        const files = {
            [HOOK]: CARRINHO,
            [APP]: `import { useCarrinho } from "./use-carrinho";
export function App() {
    const { total } = useCarrinho();
    return <p>{total}</p>;
}
`,
        };

        expect(render(traceAt(files, APP, "{total}"))).toBe(lines(
            "expression {total} @src/App.tsx:4",
            "  variable total @src/App.tsx:3",
            "    function useCarrinho() @src/use-carrinho.ts:3",
            "      function contar() @src/use-carrinho.ts:1",
            "      variable itens @src/use-carrinho.ts:4",
        ));
    });

    test("sem a propriedade no objeto devolvido, traz o objeto inteiro", () => {
        const source = `const base = { total: 1 };
function contar() { return 2; }
function useResumo() {
    return { ...base, quantidade: contar() };
}
export function App() {
    const { total } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:8",
            "  variable total @src/App.tsx:7",
            "    function useResumo() @src/App.tsx:3",
            "      variable base @src/App.tsx:1",
            "      function contar() @src/App.tsx:2",
        ));
    });

    test("sobrescrita por um spread depois dela, traz o objeto inteiro", () => {
        const source = `const extra = { total: 1 };
function contar() { return 2; }
function useResumo() {
    return { total: contar(), ...extra };
}
export function App() {
    const { total } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:8",
            "  variable total @src/App.tsx:7",
            "    function useResumo() @src/App.tsx:3",
            "      function contar() @src/App.tsx:2",
            "      variable extra @src/App.tsx:1",
        ));
    });

    test("com vários return, segue a propriedade em cada um", () => {
        const source = `function cheio() { return 1; }
function vazio() { return 0; }
function registrar() {}
function useEstoque(ativo: boolean) {
    registrar();
    if (!ativo) return { total: vazio() };
    return { total: cheio() };
}
export function App() {
    const { total } = useEstoque(true);
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:11",
            "  variable total @src/App.tsx:10",
            "    function useEstoque() @src/App.tsx:4",
            "      function vazio() @src/App.tsx:2",
            "      function cheio() @src/App.tsx:1",
        ));
    });

    test("de uma arrow que devolve o objeto direto", () => {
        const source = `function contar() { return 2; }
const useResumo = () => ({ total: contar(), outro: Math.random() });
export function App() {
    const { total } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:5",
            "  variable total @src/App.tsx:4",
            "    function useResumo() @src/App.tsx:2",
            "      function contar() @src/App.tsx:1",
        ));
    });

    test("devolvida numa variável local, segue a variável", () => {
        const source = `function contar() { return 2; }
function registrar() {}
function useResumo() {
    registrar();
    const resumo = { total: contar() };
    return resumo;
}
export function App() {
    const { total } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:10",
            "  variable total @src/App.tsx:9",
            "    function useResumo() @src/App.tsx:3",
            "      variable resumo @src/App.tsx:5",
            "        function contar() @src/App.tsx:1",
        ));
    });

    test("devolvida por outra função do projeto, segue até ela", () => {
        const source = `function contar() { return 2; }
function resumir() { return { total: contar() }; }
function useResumo() {
    return resumir();
}
export function App() {
    const { total } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:8",
            "  variable total @src/App.tsx:7",
            "    function useResumo() @src/App.tsx:3",
            "      function resumir() @src/App.tsx:2",
            "        function contar() @src/App.tsx:1",
        ));
    });

    test("os argumentos da chamada continuam no rastro", () => {
        const source = `function useDobro(valor: number) {
    return { dobro: valor * 2 };
}
const base = 21;
export function App() {
    const { dobro } = useDobro(base);
    return <p>{dobro}</p>;
}
`;

        expect(trace(source, "{dobro}")).toBe(lines(
            "expression {dobro} @src/App.tsx:7",
            "  variable dobro @src/App.tsx:6",
            "    function useDobro() @src/App.tsx:1",
            "    variable base @src/App.tsx:4",
        ));
    });

    test("uma função recursiva é cortada", () => {
        const source = `function useContagem(n: number): { total: number } {
    if (n === 0) return { total: 0 };
    return { total: useContagem(n - 1).total };
}
export function App() {
    const { total } = useContagem(3);
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:7",
            "  variable total @src/App.tsx:6",
            "    function useContagem() @src/App.tsx:1",
            "      function useContagem() @src/App.tsx:1 [cycle]",
        ));
    });
});

describe("as formas de desestruturar", () => {
    test("um array devolvido segue o índice", () => {
        const source = `function inicial() { return false; }
function criarAlternar() { return () => {}; }
function useAlternancia() {
    return [inicial(), criarAlternar()] as const;
}
export function App() {
    const [aberto] = useAlternancia();
    return <p>{String(aberto)}</p>;
}
`;

        expect(trace(source, "{String")).toBe(lines(
            "expression {String(aberto)} @src/App.tsx:8",
            "  variable aberto @src/App.tsx:7",
            "    function useAlternancia() @src/App.tsx:3",
            "      function inicial() @src/App.tsx:1",
        ));
    });

    test("aninhada, segue o caminho inteiro", () => {
        const source = `function somar() { return 3; }
function contar() { return 2; }
function useTotais() {
    return { totais: { soma: somar(), quantidade: contar() } };
}
export function App() {
    const { totais: { soma } } = useTotais();
    return <p>{soma}</p>;
}
`;

        expect(trace(source, "{soma}")).toBe(lines(
            "expression {soma} @src/App.tsx:8",
            "  variable soma @src/App.tsx:7",
            "    function useTotais() @src/App.tsx:3",
            "      function somar() @src/App.tsx:1",
        ));
    });

    test("com valor padrão, o padrão também é origem", () => {
        const source = `function contar() { return 2; }
const PADRAO = 0;
function useResumo(): { total?: number } {
    return { total: contar() };
}
export function App() {
    const { total = PADRAO } = useResumo();
    return <p>{total}</p>;
}
`;

        expect(trace(source, "{total}")).toBe(lines(
            "expression {total} @src/App.tsx:8",
            "  variable total @src/App.tsx:7",
            "    function useResumo() @src/App.tsx:3",
            "      function contar() @src/App.tsx:1",
            "    variable PADRAO @src/App.tsx:2",
        ));
    });

    test("o rest traz a função inteira", () => {
        const source = `function contar() { return 2; }
function registrar() {}
function useResumo() {
    registrar();
    return { total: contar(), outro: 1 };
}
export function App() {
    const { outro, ...resto } = useResumo();
    return <p>{resto.total}</p>;
}
`;

        expect(trace(source, "{resto")).toBe(lines(
            "expression {resto.total} @src/App.tsx:9",
            "  variable resto @src/App.tsx:8",
            "    function useResumo() @src/App.tsx:3",
            "      function registrar() @src/App.tsx:2",
            "      function contar() @src/App.tsx:1",
        ));
    });
});

describe("a leitura por ponto de um objeto do projeto", () => {
    test("segue só a propriedade lida", () => {
        const source = `function calcular() { return 10; }
function formatar() { return ""; }
const pedido = { total: calcular(), rotulo: formatar() };
export const App = () => <p>{pedido.total}</p>;
`;

        expect(trace(source, "{pedido")).toBe(lines(
            "expression {pedido.total} @src/App.tsx:4",
            "  variable pedido @src/App.tsx:3",
            "    function calcular() @src/App.tsx:1",
        ));
    });

    test("em vários níveis, segue o caminho inteiro", () => {
        const source = `function calcular() { return 10; }
function formatar() { return ""; }
const pedido = { valores: { total: calcular(), rotulo: formatar() } };
export const App = () => <p>{pedido.valores.total}</p>;
`;

        expect(trace(source, "{pedido")).toBe(lines(
            "expression {pedido.valores.total} @src/App.tsx:4",
            "  variable pedido @src/App.tsx:3",
            "    function calcular() @src/App.tsx:1",
        ));
    });

    test("de um parâmetro de callback, segue o objeto inteiro", () => {
        const source = `const itens = [{ preco: 1 }];
export const App = () => <ul>{itens.map((item) => <li>{item.preco}</li>)}</ul>;
`;

        expect(trace(source, "{item.preco")).toBe(lines(
            "expression {item.preco} @src/App.tsx:2",
            "  variable item @src/App.tsx:2",
            "    variable itens @src/App.tsx:1",
        ));
    });
});

describe("o que não muda", () => {
    test("a função inteira, quando o valor é a chamada", () => {
        const source = `function contar() { return 2; }
function registrar() {}
function useResumo() {
    registrar();
    return { total: contar() };
}
export function App() {
    const resumo = useResumo();
    return <p>{JSON.stringify(resumo)}</p>;
}
`;

        expect(trace(source, "{JSON")).toBe(lines(
            "expression {JSON.stringify(resumo)} @src/App.tsx:9",
            "  variable resumo @src/App.tsx:8",
            "    function useResumo() @src/App.tsx:3",
            "      function registrar() @src/App.tsx:2",
            "      function contar() @src/App.tsx:1",
        ));
    });

    test("uma função de pacote externo", () => {
        const source = `import { format } from "date-fns";
export function App() {
    const { length } = format(new Date(), "dd/MM");
    return <p>{length}</p>;
}
`;

        expect(trace(source, "{length}")).toBe(lines(
            "expression {length} @src/App.tsx:4",
            "  variable length @src/App.tsx:3",
            "    external format() (date-fns)",
        ));
    });
});
