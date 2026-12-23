# Rastro

**Clique num valor na tela e siga o rastro dele até o código.**

[English](README.md)

O Rastro é uma ferramenta de desenvolvimento local para projetos front-end. Você seleciona um elemento no DevTools do navegador, e o Rastro mostra de onde vem o valor que ele exibe: a função que o produz, o arquivo onde ela está e as funções que ela consome.

```
R$ 1.250,00
└ {formatBRL(total)}            src/ResumoPedido.tsx:10
  ├ formatBRL()                 src/moeda.ts:1
  └ total                       src/ResumoPedido.tsx:6
    ├ calcularTotal()           src/pedido.ts:9
    │ ├ aplicarDesconto()       src/desconto.ts:1
    │ └ somarItens()            src/pedido.ts:5
    └ itens (prop)              src/ResumoPedido.tsx:5
```

> **Situação:** em desenvolvimento. O núcleo de análise já funciona para React (JSX/TSX); o plugin de build e a extensão do DevTools são os próximos passos. Veja o [roteiro](docs/roteiro.md).

## Como vai funcionar

1. Um plugin de build (primeiro o Vite, depois webpack e outros, pelo unplugin) marca cada elemento do JSX com a posição no código, só em desenvolvimento.
2. Uma extensão do DevTools adiciona uma barra **Rastro** na aba Elements. Ao selecionar um elemento, ela pede o rastro ao dev server.
3. O núcleo segue o valor de forma estática, com o compilador do TypeScript: variáveis, imports, chamadas de função e o que cada função chama. Os adapters de cada framework completam o que só o runtime sabe, como qual componente pai passou uma prop.

## Pacotes

| Pacote | O que faz |
|---|---|
| `@rastro/core` | Análise estática do fluxo de dados: de uma posição no JSX até a árvore de origem |

## Desenvolvimento

Requer Node.js 22.18+.

```bash
npm install
npm run check   # tipos, lint e testes
```

## Licença

[MIT](LICENSE)
