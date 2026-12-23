import { describe, expect, test } from "vitest";
import { lines, render, tracePropAt } from "./support/trace.js";

const APP = "src/App.tsx";

const FILES = {
    "src/pedido.ts": `export function calcularTotal(itens: number[]) {
    return itens.reduce((soma, item) => soma + item, 0);
}
`,
    "src/Preco.tsx": `export function Preco({ valor }: { valor: number; rotulo?: string; destaque?: boolean }) {
    return <span>{valor}</span>;
}
`,
    [APP]: `import { calcularTotal } from "./pedido";
import { Preco } from "./Preco";
export function App({ itens }: { itens: number[] }) {
    const total = calcularTotal(itens);
    const opcoes = { valor: total };
    return (
        <main>
            <Preco valor={total} rotulo="Total" destaque />
            <Preco {...opcoes} valor={1} />
            <Preco valor={2} {...opcoes} />
            <Etiqueta>{total}</Etiqueta>
            {itens.map((item) => <Preco key={item} valor={item} />)}
        </main>
    );
}
function Etiqueta({ children }: { children: unknown }) {
    return <b>{children}</b>;
}
`,
};

function traceProp(snippet: string, prop: string): string {
    return render(tracePropAt(FILES, { file: APP, snippet }, prop));
}

describe("o valor que o pai passa a uma prop", () => {
    test("um atributo com expressão é seguido como qualquer expressão do JSX", () => {
        expect(traceProp("<Preco valor={total}", "valor")).toBe(lines(
            "expression {total} @src/App.tsx:8",
            "  variable total @src/App.tsx:4",
            "    function calcularTotal() @src/pedido.ts:1",
            "    prop itens @src/App.tsx:3",
        ));
    });

    test("um texto fixo é o próprio valor", () => {
        expect(traceProp("<Preco valor={total}", "rotulo")).toBe(`expression "Total" @src/App.tsx:8`);
    });

    test("um atributo sem valor também é o próprio valor", () => {
        expect(traceProp("<Preco valor={total}", "destaque")).toBe("expression destaque @src/App.tsx:8");
    });

    test("um atributo depois do spread vale sozinho", () => {
        expect(traceProp("<Preco {...opcoes} valor={1}", "valor")).toBe("expression {1} @src/App.tsx:9");
    });

    test("um spread depois do atributo pode substituí-lo: valem os dois", () => {
        expect(traceProp("<Preco valor={2}", "valor")).toBe(lines(
            "expression {2} @src/App.tsx:10",
            "expression {...opcoes} @src/App.tsx:10",
            "  variable opcoes @src/App.tsx:5",
            "    variable total @src/App.tsx:4",
            "      function calcularTotal() @src/pedido.ts:1",
            "      prop itens @src/App.tsx:3",
        ));
    });

    test("sem o atributo, um spread pode trazer a prop", () => {
        expect(traceProp("<Preco {...opcoes} valor={1}", "rotulo")).toBe(lines(
            "expression {...opcoes} @src/App.tsx:9",
            "  variable opcoes @src/App.tsx:5",
            "    variable total @src/App.tsx:4",
            "      function calcularTotal() @src/pedido.ts:1",
            "      prop itens @src/App.tsx:3",
        ));
    });

    test("children são as expressões entre as tags", () => {
        expect(traceProp("<Etiqueta>", "children")).toBe(lines(
            "expression {total} @src/App.tsx:11",
            "  variable total @src/App.tsx:4",
            "    function calcularTotal() @src/pedido.ts:1",
            "    prop itens @src/App.tsx:3",
        ));
    });

    test("dentro de um map, o item vem da lista", () => {
        expect(traceProp("<Preco key={item}", "valor")).toBe(lines(
            "expression {item} @src/App.tsx:12",
            "  variable item @src/App.tsx:12",
            "    prop itens @src/App.tsx:3",
        ));
    });

    test("uma prop que o pai não passa não tem rastro", () => {
        expect(traceProp("<Preco valor={total}", "moeda")).toBe("no-expression");
    });

    test("fora de um elemento do JSX não há rastro", () => {
        expect(traceProp("import { Preco }", "valor")).toBe("no-expression");
    });

    test("a posição pode cair em qualquer ponto da tag", () => {
        expect(traceProp("Preco valor={total}", "valor")).toBe(traceProp("<Preco valor={total}", "valor"));
    });
});
