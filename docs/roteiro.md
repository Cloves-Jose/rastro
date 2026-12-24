# Roteiro

Cada etapa termina com `npm run check` verde e algo que se possa demonstrar.

## v0.1: React no Chrome

- [x] **1. Núcleo de análise para JSX** (`@rastro/core`): de `arquivo:linha:coluna` até a cadeia de origem. Cobre variáveis, imports, funções e o que elas consomem, `useState`, `useMemo`, props e callbacks de `map`.
- [x] **2. Plugin de build** (`@rastro/unplugin`): marca cada elemento do JSX com a posição no código, só em desenvolvimento, e expõe no dev server um endpoint que chama o núcleo. Começa pelo Vite. O endpoint só responde em `localhost`.
- [x] **3. Extensão do DevTools** (`@rastro/extension`, com WXT): uma barra lateral na aba Elements que mostra o rastro do elemento selecionado (`$0`) e abre cada passo no editor.
- [x] **4. App de exemplo em React** (`examples/react`): uma loja pequena para demonstrar e testar de ponta a ponta.

## v0.2: React completo

- [x] **5. Props em runtime**: a extensão lê a árvore do React na página para saber qual componente pai passou uma prop, e o rastro continua no pai em vez de parar na prop.
- [x] **6. Posições de uma fonte só**: a marcação do JSX e a posição que o compilador passa ao React saem do mesmo código, sem compensação de coluna ([runtime](decisoes/runtime.md#a-coluna-do-compilador)).
- [x] **7. webpack**: o unplugin marca o JSX e serve o endpoint também no dev server do webpack.

## v0.3: análise mais funda

- [x] **8. A propriedade lida**: em `const { total } = useCarrinho()` ou `carrinho.total`, o rastro segue só o que a função devolve em `total`, e não tudo o que ela chama ([análise estática](decisoes/analise-estatica.md)).

## Depois

Registradas em [escopo](decisoes/escopo.md): estado global (Redux, Zustand, React Query), o caminho até a requisição HTTP, um painel próprio no DevTools, um servidor MCP para agentes de IA, uma extensão do VS Code com o mapa das funções e o Next.js.
