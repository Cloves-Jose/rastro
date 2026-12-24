// O formato que o núcleo devolve: a extensão do DevTools e os adapters só dependem disto.

/** Um ponto no código, com linha e coluna contadas a partir de 1, como nos editores. */
export interface SourceLocation {
    readonly file: string;
    readonly line: number;
    readonly column: number;
}

/**
 * - `expression`: a expressão `{...}` do JSX que foi clicada; a raiz de cada rastro.
 * - `variable`: uma variável local ou importada, seguida até o valor que a inicializa.
 * - `function`: uma função do projeto; os filhos são as funções que ela consome ou, quando só uma propriedade do que
 *   ela devolve é lida (`const { total } = useCarrinho()`), as origens dessa propriedade.
 * - `state`: um estado (`useState`); os filhos são o valor inicial.
 * - `prop`: uma prop do componente; a origem está no componente pai e só se resolve em runtime.
 * - `external`: uma função ou um valor de um pacote do node_modules.
 * - `unresolved`: uma chamada que a análise estática não consegue resolver, como `handlers[tipo]()`.
 */
export type OriginKind = "expression" | "variable" | "function" | "state" | "prop" | "external" | "unresolved";

/** Por que um nó parou de ser expandido. */
export type OriginCut = "cycle" | "depth";

export interface OriginNode {
    readonly kind: OriginKind;
    readonly name: string;
    readonly location?: SourceLocation;
    /** Só nos nós `external`: o pacote de onde o valor vem. */
    readonly module?: string;
    readonly cut?: OriginCut;
    readonly children: readonly OriginNode[];
}

export type TraceResult =
    | { readonly kind: "traced"; readonly origins: readonly OriginNode[] }
    | { readonly kind: "file-not-found"; readonly file: string }
    | { readonly kind: "position-outside-file"; readonly position: SourceLocation }
    | { readonly kind: "no-expression"; readonly position: SourceLocation };
