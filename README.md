# Rastro

**Click a value on the screen, follow its trail back to the code.**

[Português](README.pt-BR.md)

Rastro is a local development tool for front-end projects. Select an element in your browser's DevTools and Rastro shows where the value it displays comes from: the function that produces it, the file it lives in, and the functions that function depends on.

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

> **Status:** early development. The analysis core works for React (JSX/TSX); the build plugin and the DevTools extension are next. See the [roadmap](docs/roteiro.md) (in Portuguese).

## How it will work

1. A build plugin (Vite first, then webpack and others through unplugin) tags each JSX element with its source position, in development only.
2. A DevTools extension adds a **Rastro** pane to the Elements panel. When you select an element, it asks the dev server for the trail.
3. The core follows the value statically, with the TypeScript compiler: variables, imports, function calls and what each function calls in turn. Framework adapters fill in what only the runtime knows, such as which parent passed a prop.

## Packages

| Package | What it does |
|---|---|
| `@rastro/core` | Static data-flow analysis: from a JSX position to the origin tree |

## Development

Requires Node.js 22.18+.

```bash
npm install
npm run check   # types, lint and tests
```

## License

[MIT](LICENSE)
