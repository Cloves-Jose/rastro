# Props em runtime

## Contexto

A análise estática para numa prop: dentro do componente não dá para saber qual pai o renderizou. Quem sabe é o React, na página: cada componente tem uma fiber, ligada ao componente que o criou. Falta a posição, no código do pai, do elemento que criou o componente, para que o núcleo siga o valor que o pai passou.

## Decisão

- **A posição vem do compilador do JSX.** Em desenvolvimento, o compilador passa ao `jsxDEV` a posição de cada elemento no código original, e o React 19 descarta esse argumento. O plugin troca o `react/jsx-dev-runtime` por um runtime do Rastro que chama o do React e guarda, num `WeakMap` global (`USAGES_GLOBAL`), as props de cada elemento de componente apontando para essa posição.
- **A chave são as props, não a fiber.** A fiber do componente recebe as props novas a cada render (`memoizedProps`). Por isso a posição é sempre a do código atual, inclusive logo depois de um HMR.
- **O `_debugStack` do React ficou de fora.** A prova de conceito mostrou que ele não serve depois de uma edição: a fiber guarda a pilha de quando foi criada, e o source map da versão antiga já não existe no servidor.
- **Na página, a extensão sobe pela cadeia de `_debugOwner`** a partir do elemento marcado e pega a posição de cada componente acima dele, até o primeiro que não tem posição (o que o `createRoot` monta).
- **Cada prop do rastro pergunta ao pai.** As props de um rastro são do componente em volta do elemento clicado. A extensão pede ao endpoint, com `prop=`, o valor que o elemento naquela posição passa à prop. As props que aparecem nesse rastro são do pai, e o pedido seguinte vai para a posição do avô.
- **A posição do compilador é a do código marcado.** O compilador recebe o código depois da marcação dos elementos HTML, então numa linha com um elemento HTML antes do componente a coluna anda para a direita. O plugin, que causa o deslocamento, o desfaz: recalcula as marcações da linha a partir do arquivo em disco e desconta o texto delas.
- **O runtime do Rastro some das pilhas.** O módulo é servido com `x_google_ignoreList`, e o DevTools esconde o frame dele nas pilhas que o React mostra no console.

## Quando não funciona

O que falta faz a prop aparecer como antes, sem o pai; o rastro do elemento nunca deixa de aparecer:

- outra versão do React, sem `__reactFiber$` ou `_debugOwner`: o script captura qualquer erro e devolve uma lista vazia;
- o runtime clássico do JSX, ou outro bundler: sem o `WeakMap`, não há posições;
- uma prop que o pai não passa, como a que usa o valor padrão: o endpoint responde `no-expression`.

## Fica de fora

- O SSR: o Vite não passa pelos plugins os imports que deixa para o Node, e a página que a extensão inspeciona é a que o navegador montou.
- Props recebidas inteiras e repassadas, como em `formatar(props)`: aparecem como `props`, e nenhum pai passa um atributo com esse nome.
