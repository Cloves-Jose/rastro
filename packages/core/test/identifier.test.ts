import { describe, expect, test } from "vitest";
import { lines, render, traceAt } from "./support/trace.js";

const APP = "src/App.tsx";

function trace(source: string, snippet: string): string {
    return render(traceAt({ [APP]: source }, APP, snippet));
}

describe("as variáveis", () => {
    test("seguem a inicialização até o fim da cadeia", () => {
        const source = `const base = 10;
const dobro = base * 2;
export const App = () => <p>{dobro}</p>;
`;

        expect(trace(source, "{dobro}")).toBe(lines(
            "expression {dobro} @src/App.tsx:3",
            "  variable dobro @src/App.tsx:2",
            "    variable base @src/App.tsx:1",
        ));
    });

    test("desestruturadas, seguem o objeto de onde saíram", () => {
        const source = `const pedido = { numero: 42 };
const { numero } = pedido;
export const App = () => <p>{numero}</p>;
`;

        expect(trace(source, "{numero}")).toBe(lines(
            "expression {numero} @src/App.tsx:3",
            "  variable numero @src/App.tsx:2",
            "    variable pedido @src/App.tsx:1",
        ));
    });

    test("abreviadas num objeto, seguem até a própria declaração", () => {
        const source = `const preco = 10;
const item = { preco };
export const App = () => <p>{JSON.stringify(item)}</p>;
`;

        expect(trace(source, "{JSON")).toBe(lines(
            "expression {JSON.stringify(item)} @src/App.tsx:3",
            "  variable item @src/App.tsx:2",
            "    variable preco @src/App.tsx:1",
        ));
    });

    test("citadas duas vezes na mesma expressão, aparecem uma vez", () => {
        const source = `const lado = 3;
export const App = () => <p>{lado * lado}</p>;
`;

        expect(trace(source, "{lado")).toBe(lines(
            "expression {lado * lado} @src/App.tsx:2",
            "  variable lado @src/App.tsx:1",
        ));
    });

    test("declaradas sem valor não têm filhos", () => {
        const source = `let titulo: string;
export const App = () => <p>{titulo}</p>;
`;

        expect(trace(source, "{titulo}")).toBe(lines(
            "expression {titulo} @src/App.tsx:2",
            "  variable titulo @src/App.tsx:1",
        ));
    });

    test("uma enum aparece só com a posição", () => {
        const source = `enum Status { Aberto = "aberto" }
export const App = () => <p>{Status.Aberto}</p>;
`;

        expect(trace(source, "{Status")).toBe(lines(
            "expression {Status.Aberto} @src/App.tsx:2",
            "  variable Status @src/App.tsx:1",
        ));
    });
});

describe("as props", () => {
    test("desestruturadas no parâmetro do componente", () => {
        const source = `export function Preco({ valor }: { valor: number }) {
    return <span>{valor}</span>;
}
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:2",
            "  prop valor @src/App.tsx:1",
        ));
    });

    test("recebidas inteiras como props", () => {
        const source = `export function Preco(props: { valor: number }) {
    return <span>{props.valor}</span>;
}
`;

        expect(trace(source, "{props")).toBe(lines(
            "expression {props.valor} @src/App.tsx:2",
            "  prop valor @src/App.tsx:1",
        ));
    });

    test("recebidas inteiras e lidas em profundidade, valem pela prop do primeiro nível", () => {
        const source = `export function Preco(props: { pedido: { total: number } }) {
    return <span>{props.pedido.total}</span>;
}
`;

        expect(trace(source, "{props")).toBe(lines(
            "expression {props.pedido.total} @src/App.tsx:2",
            "  prop pedido @src/App.tsx:1",
        ));
    });

    test("recebidas inteiras e repassadas, aparecem pelo nome do parâmetro", () => {
        const source = `export function Preco(props: { valor: number }) {
    return <span>{formatar(props)}</span>;
}
function formatar(props: { valor: number }) {
    return String(props.valor);
}
`;

        expect(trace(source, "{formatar")).toBe(lines(
            "expression {formatar(props)} @src/App.tsx:2",
            "  function formatar() @src/App.tsx:4",
            "  prop props @src/App.tsx:1",
        ));
    });

    test("renomeadas na desestruturação, aparecem pelo nome da prop", () => {
        const source = `export function Preco({ valor: v }: { valor: number }) {
    return <span>{v}</span>;
}
`;

        expect(trace(source, "{v}")).toBe(lines(
            "expression {v} @src/App.tsx:2",
            "  prop valor @src/App.tsx:1",
        ));
    });

    test("de um componente com nome dentro do memo", () => {
        const source = `import { memo } from "react";
export const Preco = memo(function Preco({ valor }: { valor: number }) {
    return <span>{valor}</span>;
});
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:3",
            "  prop valor @src/App.tsx:2",
        ));
    });

    test("de uma arrow function dentro do memo", () => {
        const source = `import { memo } from "react";
export const Preco = memo(({ valor }: { valor: number }) => <span>{valor}</span>);
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:2",
            "  prop valor @src/App.tsx:2",
        ));
    });

    test("de um componente com nome dentro do forwardRef", () => {
        const source = `import { forwardRef } from "react";
export const Campo = forwardRef(function Campo({ rotulo }: { rotulo: string }, ref) {
    return <label>{rotulo}</label>;
});
`;

        expect(trace(source, "{rotulo}")).toBe(lines(
            "expression {rotulo} @src/App.tsx:3",
            "  prop rotulo @src/App.tsx:2",
        ));
    });
});

describe("os parâmetros de callbacks", () => {
    test("num map, o item vem da lista", () => {
        const source = `export function Lista({ itens }: { itens: { nome: string }[] }) {
    return <ul>{itens.map((item) => <li>{item.nome}</li>)}</ul>;
}
`;

        expect(trace(source, "{item.nome}")).toBe(lines(
            "expression {item.nome} @src/App.tsx:2",
            "  variable item @src/App.tsx:2",
            "    prop itens @src/App.tsx:1",
        ));
    });

    test("desestruturados no callback, também vêm da lista", () => {
        const source = `export function Lista({ itens }: { itens: { nome: string }[] }) {
    return <ul>{itens.map(({ nome }) => <li>{nome}</li>)}</ul>;
}
`;

        expect(trace(source, "<li>")).toBe(lines(
            "expression {nome} @src/App.tsx:2",
            "  variable nome @src/App.tsx:2",
            "    prop itens @src/App.tsx:1",
        ));
    });

    test("de uma função comum, não têm origem que a análise estática enxergue", () => {
        const source = `export function App() {
    const rotulo = (texto: string) => <b>{texto}</b>;
    return rotulo("oi");
}
`;

        expect(trace(source, "{texto}")).toBe("expression {texto} @src/App.tsx:2");
    });
});

describe("o estado", () => {
    test("vem do valor inicial do useState", () => {
        const source = `import { useState } from "react";
function valorInicial() {
    return 0;
}
export function Contador() {
    const [contador] = useState(valorInicial());
    return <p>{contador}</p>;
}
`;

        expect(trace(source, "{contador}")).toBe(lines(
            "expression {contador} @src/App.tsx:7",
            "  state contador @src/App.tsx:6",
            "    function valorInicial() @src/App.tsx:2",
        ));
    });

    test("um useState que não é do React é uma função qualquer", () => {
        const source = `function useState(inicial: number): [number] {
    return [inicial];
}
export function Contador() {
    const [contador] = useState(0);
    return <p>{contador}</p>;
}
`;

        expect(trace(source, "{contador}")).toBe(lines(
            "expression {contador} @src/App.tsx:6",
            "  variable contador @src/App.tsx:5",
            "    function useState() @src/App.tsx:1",
        ));
    });
});

describe("os valores de pacotes", () => {
    test("param no pacote de onde vieram", () => {
        const source = `import { format } from "date-fns";
const formatar = format;
export const App = () => <p>{formatar}</p>;
`;

        expect(trace(source, "{formatar}")).toBe(lines(
            "expression {formatar} @src/App.tsx:3",
            "  variable formatar @src/App.tsx:2",
            "    external format (date-fns)",
        ));
    });
});
