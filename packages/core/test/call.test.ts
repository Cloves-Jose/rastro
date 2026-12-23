import { describe, expect, test } from "vitest";
import { lines, render, traceAt } from "./support/trace.js";

const APP = "src/App.tsx";

function trace(source: string, snippet: string): string {
    return render(traceAt({ [APP]: source }, APP, snippet));
}

describe("as funções do projeto", () => {
    test("declaradas como const também são funções", () => {
        const source = `const saudar = (nome: string) => "Olá, " + nome;
export const App = () => <p>{saudar("Ana")}</p>;
`;

        expect(trace(source, "{saudar")).toBe(lines(
            "expression {saudar(\"Ana\")} @src/App.tsx:2",
            "  function saudar() @src/App.tsx:1",
        ));
    });

    test("um método de objeto é seguido pelo nome", () => {
        const source = `const contas = {
    dobrar(valor: number) {
        return valor * 2;
    },
};
const base = 4;
export const App = () => <p>{contas.dobrar(base)}</p>;
`;

        expect(trace(source, "{contas")).toBe(lines(
            "expression {contas.dobrar(base)} @src/App.tsx:7",
            "  function dobrar() @src/App.tsx:2",
            "  variable contas @src/App.tsx:1",
            "  variable base @src/App.tsx:6",
        ));
    });

    test("uma função chamada duas vezes no corpo aparece uma vez", () => {
        const source = `function arredondar(valor: number) {
    return Math.round(valor);
}
function media(a: number, b: number) {
    return arredondar(a) + arredondar(b);
}
export const App = () => <p>{media(1, 2)}</p>;
`;

        expect(trace(source, "{media")).toBe(lines(
            "expression {media(1, 2)} @src/App.tsx:7",
            "  function media() @src/App.tsx:4",
            "    function arredondar() @src/App.tsx:1",
        ));
    });

    test("uma recursão é cortada quando a função reaparece no mesmo ramo", () => {
        const source = `function fatorial(n: number): number {
    return n <= 1 ? 1 : n * fatorial(n - 1);
}
export const App = () => <p>{fatorial(5)}</p>;
`;

        expect(trace(source, "{fatorial")).toBe(lines(
            "expression {fatorial(5)} @src/App.tsx:4",
            "  function fatorial() @src/App.tsx:1",
            "    function fatorial() @src/App.tsx:1 [cycle]",
        ));
    });

    test("uma cadeia longa demais é cortada", () => {
        const functions = Array.from({ length: 20 }, (_, index) => `function f${index}(): number { return f${index + 1}(); }`);
        const source = `${functions.join("\n")}
function f20(): number { return 0; }
export const App = () => <p>{f0()}</p>;
`;

        expect(trace(source, "{f0")).toContain("[depth]");
    });
});

describe("as funções de fora do projeto", () => {
    test("a biblioteca padrão é omitida, mas o objeto em que ela foi chamada é seguido", () => {
        const source = `const preco = 9.5;
export const App = () => <p>{preco.toFixed(2)}</p>;
`;

        expect(trace(source, "{preco")).toBe(lines(
            "expression {preco.toFixed(2)} @src/App.tsx:2",
            "  variable preco @src/App.tsx:1",
        ));
    });

    test("uma função de pacote aparece com o nome do pacote", () => {
        const source = `import { format } from "date-fns";
export const App = () => <p>{format(new Date(), "dd/MM")}</p>;
`;

        expect(trace(source, "{format")).toBe(lines(
            "expression {format(new Date(), \"dd/MM\")} @src/App.tsx:2",
            "  external format() (date-fns)",
        ));
    });

    test("uma chamada dinâmica fica marcada como não resolvida", () => {
        const source = `const formatadores: Record<string, () => string> = {};
const tipo = "moeda";
export const App = () => <p>{formatadores[tipo]()}</p>;
`;

        expect(trace(source, "{formatadores")).toBe(lines(
            "expression {formatadores[tipo]()} @src/App.tsx:3",
            "  unresolved formatadores[tipo]() @src/App.tsx:3",
        ));
    });
});

describe("o useMemo", () => {
    test("é transparente: o valor vem do que o callback devolve", () => {
        const source = `import { useMemo } from "react";
function calcular() {
    return 1;
}
export function App() {
    const valor = useMemo(() => {
        const parcial = calcular();
        return parcial + 1;
    }, []);
    return <p>{valor}</p>;
}
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:10",
            "  variable valor @src/App.tsx:6",
            "    variable parcial @src/App.tsx:7",
            "      function calcular() @src/App.tsx:2",
        ));
    });

    test("pelo namespace do React também", () => {
        const source = `import * as React from "react";
const base = 2;
export function App() {
    const valor = React.useMemo(() => base * 2, []);
    return <p>{valor}</p>;
}
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:5",
            "  variable valor @src/App.tsx:4",
            "    variable base @src/App.tsx:2",
        ));
    });

    test("com um callback escrito como function", () => {
        const source = `import { useMemo } from "react";
const base = 2;
export function App() {
    const valor = useMemo(function () {
        return base * 2;
    }, []);
    return <p>{valor}</p>;
}
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:7",
            "  variable valor @src/App.tsx:4",
            "    variable base @src/App.tsx:2",
        ));
    });

    test("ignora o return de uma function dentro do callback", () => {
        const source = `import { useMemo } from "react";
const base = 2;
const outro = 3;
export function App() {
    const valor = useMemo(() => {
        const ignorar = [1].map(function () {
            return outro;
        });
        return base * ignorar.length;
    }, []);
    return <p>{valor}</p>;
}
`;

        expect(trace(source, "{valor}")).toBe(lines(
            "expression {valor} @src/App.tsx:11",
            "  variable valor @src/App.tsx:5",
            "    variable base @src/App.tsx:2",
            "    variable ignorar @src/App.tsx:6",
            "      variable outro @src/App.tsx:3",
        ));
    });
});
