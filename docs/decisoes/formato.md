# Formato do rastro

## Contexto

O núcleo roda no dev server; a extensão roda no navegador. O formato que viaja entre eles precisa ser simples, serializável em JSON e estável.

## Decisão

- Uma árvore de `OriginNode`, definida em `packages/core/src/origin.ts`: `kind`, `name`, `location` (arquivo relativo à raiz, linha e coluna a partir de 1), `module` nos pacotes externos, `cut` quando a expansão parou, e `children`.
- A raiz de cada rastro é um nó `expression`: a expressão `{...}` do JSX ou, no rastro de uma prop, o que o pai passa a ela (uma expressão, um spread, um texto fixo ou um atributo sem valor).
- Os filhos de um nó `function` são as funções que ela consome ou, quando só uma propriedade do retorno é lida, as origens dessa propriedade. A forma do nó é a mesma nos dois casos.
- Um nó `prop` sai do núcleo sem filhos e leva o nome que o pai usa no atributo. A extensão o completa em runtime com o rastro do valor que o pai passou ([runtime](runtime.md)).
- O resultado de um rastro é uma união com `kind`: `traced`, `file-not-found`, `position-outside-file` ou `no-expression`. Erro de entrada é valor, não exceção.
- Os nomes são dados, não texto para pessoas: o idioma fica por conta da extensão.
- Entre o plugin e a extensão, o contrato está em `@rastro/unplugin/protocol`:
  - o atributo `data-rastro-source` com `arquivo:linha:coluna`;
  - o caminho do endpoint, com o parâmetro opcional `prop`;
  - a resposta dele: o `TraceResult`, `invalid-request` ou `forbidden`;
  - o `WeakMap` global (`USAGES_GLOBAL`) em que o runtime do JSX guarda a posição de cada componente.

  O módulo não depende do Node, porque também roda no navegador.
