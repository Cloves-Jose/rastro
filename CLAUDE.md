# Rastro — instruções para o Claude

**Rastro** é uma ferramenta de desenvolvimento local para front-end: o dev seleciona um elemento no DevTools do navegador e vê de onde vem o valor que ele mostra, ou seja, a função que o produz, o arquivo e as funções que ela consome. Funciona com vários frameworks. É também um projeto de portfólio e será open source.

Responda em português do Brasil.

## Como trabalhar aqui

- O Claude implementa. Numa mudança que não seja trivial, apresente antes o plano: os arquivos, a abordagem e os riscos.
- Para um bug, escreva primeiro um teste que o reproduza e falhe; depois, a correção.
- Trabalhe num branch: a `main` só recebe PRs com o CI verde. Commits em português, no formato Conventional Commits (`feat:`, `fix:`, `docs:`). Commits e PRs não levam co-autoria nem atribuição do Claude (`Co-Authored-By`, "Generated with Claude Code").
- **Nunca publique nada** (npm, Chrome Web Store, tag, *release*) sem um pedido explícito do autor.
- Siga o [roteiro](docs/roteiro.md). Uma ideia que não serve ao [escopo](docs/decisoes/escopo.md) é registrada lá, em vez de implementada.

## Pronto significa

1. `npm run check` passa (tipos, lint e todos os testes), com testes do comportamento novo.
2. O que muda para quem usa o Rastro está no `CHANGELOG.md` (em inglês) e nos READMEs.
3. Se uma decisão mudou, o arquivo dela em `docs/decisoes/` também mudou; ao terminar uma etapa do roteiro, marque-a lá.

Não registre aqui o progresso nem descreva arquivos: o que foi feito fica no Git e no `CHANGELOG.md`. Este arquivo só muda quando uma regra muda.

## Comandos

Rodam a partir da raiz; para um pacote só, `--workspace <nome>`.

```bash
npm run check       # tipos, lint e testes: rode antes de dar algo por pronto
npm run typecheck   # tsc em cada pacote
npm run lint        # oxlint: limites de tamanho e de complexidade
npm test            # Vitest em todos os pacotes
```

Ambiente: Windows, Node.js 22.18+, TypeScript estrito (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Rode o Vitest a partir de `D:\Projetos\rastro`, com o drive em maiúsculo, como no frevo.

## Arquitetura

| Pasta | O que é |
|---|---|
| `packages/core` | `@rastro/core`: a análise estática, de uma expressão do JSX até as funções que produzem o valor |
| `packages/unplugin` | `@rastro/unplugin`: marca o JSX com a posição no código e serve o rastro no dev server |
| `packages/extension` | `@rastro/extension`: a barra Rastro na aba Elements do DevTools (WXT) |
| `examples/react` | A loja de exemplo: demonstra o Rastro e o testa de ponta a ponta |

Os próximos pacotes (adapters de runtime) estão no [roteiro](docs/roteiro.md), cada um com a sua etapa.

- O formato de saída (`OriginNode`, em `packages/core/src/origin.ts`) é o contrato entre o núcleo, os adapters e a extensão. Mudá-lo é uma decisão: registre em `docs/decisoes/formato.md`.
- O núcleo não depende de navegador nem de framework de UI. O que é de um framework (como os hooks do React) fica num módulo com o nome dele.
- Entre pacotes, importe pelo nome (`@rastro/core`), nunca por caminho relativo.
- Um pacote ou uma pasta nova precisa de justificativa.

Antes de mexer numa área, leia a decisão dela em [docs/decisoes](docs/decisoes/README.md).

## Padrões de código

O lint barra funções com mais de 20 linhas, mais de 3 parâmetros, mais de 2 níveis de bloco, arquivos com mais de 500 linhas, `any`, condições negadas com `else` e ciclos de import. Não desligue uma regra para passar: divida o código. O que ele não vê:

- **Uma palavra por conceito:** `trace` produz origens, `resolve` encontra uma declaração, `find` procura nós na árvore, `locate` converte um nó em posição.
- **Erro esperado é valor:** a entrada que vem de fora (arquivo, posição) devolve uma união com `kind`; exceção é só para a falha inesperada.
- **Uma escolha, um lugar:** o mesmo `kind` só é decidido uma vez; na segunda, use um mapa (como os `tracers` por `SyntaxKind`).
- **Um nível de abstração por função**, e o arquivo se lê de cima para baixo: cada função é seguida pelas que ela chama.
- **Sem parâmetro booleano** e **sem literais mágicos**: a constante fica num módulo só.
- **Comentários só com o porquê:** intenção, limite da análise ou alerta de consequência.
- `interface` para modelos, `type` para uniões. Arquivos em `kebab-case`.
- A solução mais simples que funcione.

### Testes

Vitest, pelo comportamento e não pela implementação: um conceito por teste. `test/` espelha `src/`, e os helpers ficam em `test/support/`: procure lá antes de criar outro. Os casos de análise usam arquivos em memória (`traceAt`) e comparam o rastro em texto (`render`); só o que depende de disco usa `test/fixtures/`.
