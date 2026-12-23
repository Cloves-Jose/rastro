import type { InMemoryFiles } from "../../src/index.js";

// Uma loja pequena, com o valor da tela passando por três arquivos: o exemplo do README.
export const LOJA: InMemoryFiles = {
    "src/moeda.ts": `export function formatBRL(valor: number): string {
    return valor.toFixed(2);
}
`,
    "src/desconto.ts": `export function aplicarDesconto(valor: number): number {
    return valor * 0.9;
}
`,
    "src/pedido.ts": `import { aplicarDesconto } from "./desconto";

export interface Item { preco: number }

export function somarItens(itens: Item[]): number {
    return itens.reduce((total, item) => total + item.preco, 0);
}

export const calcularTotal = (itens: Item[]) => aplicarDesconto(somarItens(itens));
`,
    "src/ResumoPedido.tsx": `import { useMemo } from "react";
import { formatBRL } from "./moeda";
import { calcularTotal, type Item } from "./pedido";

export function ResumoPedido({ itens, cliente }: { itens: Item[]; cliente: string }) {
    const total = useMemo(() => calcularTotal(itens), [itens]);
    return (
        <section>
            <h2>{cliente}</h2>
            <p>{formatBRL(total)}</p>
            <Etiqueta texto={cliente} valor={total} />
            <footer>{cliente} — {itens.length}</footer>
        </section>
    );
}

function Etiqueta({ texto }: { texto: string; valor: number }) {
    return <small>{texto}</small>;
}
`,
};
