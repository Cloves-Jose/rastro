# Escopo

## O que o Rastro é

Uma ferramenta de **desenvolvimento local** que responde, para um valor na tela: qual função o produz, em que arquivo ela está e quais funções ela consome. A resposta aparece **no DevTools do navegador**, ao lado de Styles e Computed, porque é lá que o dev já está quando investiga um valor errado. Foca em **React**: o que é do React fica isolado em módulos com o nome dele.

## O que o Rastro não é

- **Não roda em produção.** O plugin some do build de produção, e o endpoint do dev server só responde em `localhost`: expor o mapa do código-fonte seria um risco.
- **Não é um "clique para abrir o arquivo".** Isso já existe (code-inspector-plugin, LocatorJS). O Rastro começa onde essas ferramentas param: no valor, não no componente.
- **Não cobre outros frameworks.** Vue, Svelte, Solid e Angular ficam para projetos à parte. Levar outro framework para este repositório traria o risco de quebrar o fluxo do React, que já funciona; o que valer a pena compartilhar vai pelo `@rastro/core` como pacote.
- **Não cobre o runtime clássico do JSX** (`React.createElement`), o de projetos anteriores ao React 17 ou configurados para ele. O Vite, o Next.js e o Create React App usam o automático por padrão, e é dele que vem a posição de cada elemento.
- **Não é um depurador com viagem no tempo** como o Replay.io. A análise é estática, e o runtime só complementa o que ela não enxerga, como a origem de uma prop.

## Ideias para depois

Ficam aqui até virarem uma etapa do roteiro.

- Estado global: Redux, Zustand, Context e React Query, instrumentando quem escreve o valor.
- Seguir o valor até a requisição HTTP que o trouxe e, com OpenTelemetry, até o back-end.
- Desestruturação de hooks customizados (`const { total } = useCarrinho()`) indo direto ao `return` do hook, em vez do hook inteiro.
- Um painel próprio no DevTools, com a árvore inteira, busca e histórico.
- Um servidor MCP, para agentes de IA perguntarem a origem de um valor.
- Uma extensão do VS Code: o clique num passo abre o editor e, nele, um painel com o mapa das funções e de onde cada uma está. Muda a dinâmica do projeto, que hoje mostra o rastro no DevTools.
- Trocar o parser por um em Rust (oxc) se a análise ficar lenta em projetos grandes.
- O Next.js, que não usa o `webpack-dev-server` e, em desenvolvimento, usa o Turbopack: o endpoint precisaria de outro caminho até o servidor dele.
