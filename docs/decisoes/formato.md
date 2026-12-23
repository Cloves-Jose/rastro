# Formato do rastro

## Contexto

O núcleo roda no dev server; a extensão roda no navegador. O formato que viaja entre eles precisa ser simples, serializável em JSON e estável.

## Decisão

- Uma árvore de `OriginNode`, definida em `packages/core/src/origin.ts`: `kind`, `name`, `location` (arquivo relativo à raiz, linha e coluna a partir de 1), `module` nos pacotes externos, `cut` quando a expansão parou, e `children`.
- A raiz de cada rastro é um nó `expression`, a expressão `{...}` do JSX.
- O resultado de um rastro é uma união com `kind`: `traced`, `file-not-found`, `position-outside-file` ou `no-expression`. Erro de entrada é valor, não exceção.
- Os nomes são dados, não texto para pessoas: o idioma fica por conta da extensão.
