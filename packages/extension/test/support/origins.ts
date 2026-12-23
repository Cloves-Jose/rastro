import type { OriginNode } from "@rastro/core";

export const LOCATION = { file: "src/Preco.tsx", line: 4, column: 33 };

/** Um rastro com um passo de cada tipo que a barra trata de forma diferente. */
export const ORIGINS: readonly OriginNode[] = [{
    kind: "expression",
    name: "{formatarPreco(total)}",
    location: LOCATION,
    children: [
        { kind: "function", name: "formatarPreco()", location: { file: "src/preco.ts", line: 1, column: 1 }, children: [] },
        { kind: "prop", name: "total", location: { file: "src/Preco.tsx", line: 3, column: 24 }, children: [] },
        { kind: "external", name: "format", module: "date-fns", children: [] },
        { kind: "function", name: "contar()", location: { file: "src/contar.ts", line: 1, column: 1 }, cut: "cycle", children: [] },
    ],
}];
