# Rastro

**Click a value on the screen, follow its trail back to the code.**

[Português](README.pt-BR.md)

Rastro is a local development tool for React projects. Select an element in your browser's DevTools and Rastro shows where the value it displays comes from: the function that produces it, the file it lives in, and the functions that function depends on.

```
R$ 1.250,00
└ {formatBRL(total)}            src/ResumoPedido.tsx:10
  ├ formatBRL()                 src/moeda.ts:1
  └ total                       src/ResumoPedido.tsx:6
    ├ calcularTotal()           src/pedido.ts:9
    │ ├ aplicarDesconto()       src/desconto.ts:1
    │ └ somarItens()            src/pedido.ts:5
    └ itens (prop)              src/ResumoPedido.tsx:5
      └ {pedido.itens}          src/Checkout.tsx:14
```

> **Status:** early development. The analysis core works for React (JSX/TSX), the plugin for Vite and webpack serves its traces from the dev server, the DevTools extension shows them in the Elements panel, following props up to the parent component that passed them, and a React example app lets you try it. See what comes next in the [roadmap](docs/roteiro.md) (in Portuguese).

## How it works

1. A build plugin (Vite or webpack, through unplugin) tags each JSX element with its source position, in development only.
2. A DevTools extension adds a **Rastro** pane to the Elements panel. When you select an element, it asks the dev server for the trail.
3. The core follows the value statically, with the TypeScript compiler: variables, imports, function calls and what each function calls in turn. When only a property is read, as in `const { total } = useCart()`, the trail follows only what the function returns in it. When the value comes from a prop, the extension finds the parent in React's component tree in the page, and the trail continues where the parent passed it.

## Packages

| Package | What it does |
|---|---|
| `@rastro/core` | Static data-flow analysis: from a JSX position to the origin tree |
| `@rastro/unplugin` | Build plugin: tags JSX with source positions and serves traces from the dev server |
| `@rastro/extension` | Chrome DevTools extension: the **Rastro** pane in the Elements panel |

## Try it

The repository has a small React store where every value on the screen has a trail:

```bash
npm install
npm run dev --workspace examples/react
```

To try it with webpack instead, run `npm run dev:webpack --workspace examples/react`.

Open it at `http://localhost:5173`, load the DevTools extension (below) and select the order total in the Elements panel. The **Rastro** pane shows the chain from `formatPrice(total)` through `useMemo`, `subtotal`, `discountFor` and `shippingFor`.

## Using the Vite plugin

```ts
// vite.config.ts
import react from "@vitejs/plugin-react";
import rastro from "@rastro/unplugin/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [rastro(), react()],
});
```

In development, each HTML element rendered from JSX carries its position, such as `data-rastro-source="src/Preco.tsx:4:12"`, and the dev server answers with the trail of that position:

```bash
curl "http://localhost:5173/__rastro/trace?file=src/Preco.tsx&line=4&column=12"
```

JSX must use the automatic runtime in development, the default in Vite and `@vitejs/plugin-react`. The endpoint only answers requests from `localhost`, and production builds carry neither the attribute nor the endpoint. If your app's `tsconfig` is not `tsconfig.app.json` or `tsconfig.json`, pass it with `rastro({ tsconfig: "tsconfig.web.json" })`.

## Using the webpack plugin

```js
// webpack.config.js
import rastro from "@rastro/unplugin/webpack";

export default {
  mode: "development",
  plugins: [rastro()],
  // babel-loader or swc-loader, with the automatic JSX runtime in development
};
```

Run it with `webpack serve`: the plugin adds the endpoint to `devServer.setupMiddlewares` and keeps the middlewares you already have. With Babel 8, turn on `developmentSourceSelf: true` in `@babel/preset-react`, or Babel won't pass the source position to React. If you start `webpack-dev-server` from Node, pass it `compiler.options.devServer`. Next.js is not supported: it doesn't use `webpack-dev-server`, and it runs Turbopack in development.

## Loading the DevTools extension

The extension is not in the Chrome Web Store yet. To try it from this repository:

1. Build it: `npm run build --workspace @rastro/extension`.
2. Open `chrome://extensions`, turn on **Developer mode** and click **Load unpacked**.
3. Pick the `packages/extension/.output/chrome-mv3` folder.
4. Start your Vite app with the plugin, open it at `localhost`, open DevTools and select an element in the Elements panel. The **Rastro** pane is next to Styles and Computed.

Click a file to open that step in your editor, through the `/__open-in-editor` middleware of Vite.

## Development

Requires Node.js 22.18+.

```bash
npm install
npm run check   # types, lint and tests
```

## License

[MIT](LICENSE)
