// O que o plugin combina com a extensão do DevTools: ela lê o atributo no DOM e chama o endpoint.

/** O atributo que leva a posição de cada elemento do JSX até o DOM. */
export const SOURCE_ATTRIBUTE = "data-rastro-source";

/** O caminho do endpoint no dev server; os parâmetros são `file`, `line` e `column`. */
export const TRACE_PATH = "/__rastro/trace";
