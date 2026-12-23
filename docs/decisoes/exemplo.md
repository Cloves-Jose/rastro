# App de exemplo

## Contexto

O Rastro precisa de um app para ser demonstrado e para ser testado de ponta a ponta: o plugin marcando um projeto React de verdade, com o Vite, e o núcleo seguindo o valor por vários arquivos.

## Decisão

- **Uma loja pequena em React** (`examples/react`): catálogo, carrinho e resumo do pedido, com os dados num módulo `.ts` e sem back-end. Cada parte da tela exercita um caso da análise: prop e função importada (o preço), callback do `map` (as categorias), `useState` (a categoria escolhida), componente no `memo` (a linha do carrinho), componente no `forwardRef` (o cupom), `useMemo` com uma cadeia de funções (o total) e dois limites documentados, a chamada dinâmica (o frete) e o hook desestruturado (o contador do carrinho).
- **Em inglês**, na tela e no código: quem chega pelo repositório entende o rastro sem traduzir.
- **Um workspace, não um pacote**: `examples/*` entra no `workspaces` da raiz para usar o plugin pelo código-fonte. O exemplo é privado e nunca é publicado.
- **O teste usa a configuração do próprio exemplo**: sobe o dev server, confere que o plugin marcou cada elemento, pede o rastro ao endpoint e compara a árvore em texto. O elemento é achado por um trecho do código, e não por linha e coluna fixas, para que editar o exemplo não quebre o teste sem motivo. Outro teste confere que o build de produção não leva o atributo.
- **O `npm run dev` do exemplo gera antes o build do núcleo e do plugin**, porque o Vite carrega a configuração pelo Node, que lê o `dist` dos pacotes.

## Fora

- **O Chrome não roda no teste**, como na [extensão](extensao.md): automatizar a aba Elements com uma extensão carregada depende de APIs internas do DevTools.
