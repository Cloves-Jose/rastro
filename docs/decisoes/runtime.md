# Props em runtime

## Contexto

A análise estática para numa prop: dentro do componente não dá para saber qual pai o renderizou. Quem sabe é o React, na página: cada componente tem uma fiber, ligada ao componente que o criou. Falta a posição, no código do pai, do elemento que criou o componente, para que o núcleo siga o valor que o pai passou.

## Decisão

- **A posição vem do compilador do JSX.** Em desenvolvimento, o compilador passa ao `jsxDEV` a posição de cada elemento no código original, e o React 19 descarta esse argumento. O plugin troca o `react/jsx-dev-runtime` por um runtime do Rastro que chama o do React e guarda, num `WeakMap` global (`USAGES_GLOBAL`), as props de cada elemento de componente apontando para essa posição.
- **A chave são as props, não a fiber.** A fiber do componente recebe as props novas a cada render (`memoizedProps`). Por isso a posição é sempre a do código atual, inclusive logo depois de um HMR.
- **O `_debugStack` do React ficou de fora.** A prova de conceito mostrou que ele não serve depois de uma edição: a fiber guarda a pilha de quando foi criada, e o source map da versão antiga já não existe no servidor.
- **Na página, a extensão sobe pela cadeia de `_debugOwner`** a partir do elemento marcado e pega a posição de cada componente acima dele, até o primeiro que não tem posição (o que o `createRoot` monta).
- **A cadeia parte da fiber atual do elemento.** O React alterna entre duas cópias de cada fiber, e o `__reactFiber$` do elemento guarda a do render em que ele foi criado. A atual é a que tem as mesmas props que o React pôs no elemento no último commit (`__reactProps$`). Partir da outra daria o pai do render anterior.
- **Cada prop do rastro pergunta ao pai.** As props de um rastro são do componente em volta do elemento clicado. A extensão pede ao endpoint, com `prop=`, o valor que o elemento naquela posição passa à prop. As props que aparecem nesse rastro são do pai, e o pedido seguinte vai para a posição do avô.
- **A marcação e o runtime leem a mesma posição.** O plugin marca os elementos HTML depois do compilador, com a posição que ele passa ao `jsxDEV` ([plugin](plugin.md)). O compilador lê o código que o dev escreveu, sem nada acrescentado, então a posição de um componente é a do código original, com ou sem elemento HTML antes dele na linha.
- **O runtime do Rastro some das pilhas.** O módulo é servido com `x_google_ignoreList`, e o DevTools esconde o frame dele nas pilhas que o React mostra no console.

## A coluna do compilador

Até a etapa 6, a marcação rodava antes do compilador, que via o código já com os atributos: numa linha com um elemento HTML antes do componente (`<section><Preco valor={total} />`), a coluna que ele passava ao `jsxDEV` ficava à direita da real. O endpoint compensava, relendo o arquivo do disco e descontando o texto das marcas, e errava quando o disco já não era o que o navegador executava, como numa edição com erro de sintaxe.

A marcação passou para depois do compilador, e a compensação saiu. Os outros caminhos considerados:

- **Pôr o atributo pelo runtime do Rastro:** o SSR não passa por ele, e o React avisaria na hidratação que os atributos do servidor e do cliente são diferentes.
- **Mandar com o módulo a tabela do texto inserido**, para o runtime descontar: mantinha o runtime clássico marcado, mas também uma conta entre duas posições, um módulo virtual por arquivo e, como a tabela não cabe na URL de um arquivo grande (o dev server recusa acima de 16 KB), um estado no servidor.
- **Deixar o atributo e ler a posição do elemento HTML pelo `WeakMap`:** apagava a marcação, mas tirava o atributo do DOM, que é uma pista visível no Elements.

O custo é o runtime clássico do JSX, que não passa posição ao `jsxDEV` e fica sem marcação ([escopo](escopo.md)).

## Quando não funciona

O que falta faz a prop aparecer como antes, sem o pai; o rastro do elemento nunca deixa de aparecer:

- outra versão do React, sem `__reactFiber$` ou `_debugOwner`: o script captura qualquer erro e devolve uma lista vazia;
- outro bundler: sem o runtime do Rastro, não há posições;
- uma prop que o pai não passa, como a que usa o valor padrão: o endpoint responde `no-expression`.

## Fica de fora

- O SSR: o Vite não passa pelos plugins os imports que deixa para o Node, e a página que a extensão inspeciona é a que o navegador montou.
- Props recebidas inteiras e repassadas, como em `formatar(props)`: aparecem como `props`, e nenhum pai passa um atributo com esse nome.
