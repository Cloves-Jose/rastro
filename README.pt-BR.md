# Rastro

**Clique num valor na tela e siga o rastro dele até o código.**

[English](README.md)

O Rastro é uma ferramenta de desenvolvimento local para projetos React. Você seleciona um elemento no DevTools do navegador, e o Rastro mostra de onde vem o valor que ele exibe: a função que o produz, o arquivo onde ela está e as funções que ela consome.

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

> **Situação:** em desenvolvimento. O núcleo de análise já funciona para React (JSX/TSX), o plugin do Vite e do webpack serve o rastro a partir do dev server, a extensão do DevTools o mostra na aba Elements, seguindo as props até o componente pai que as passou, e um app de exemplo em React permite experimentar. Os próximos passos estão no [roteiro](docs/roteiro.md).

## Como funciona

1. Um plugin de build (Vite ou webpack, pelo unplugin) marca cada elemento do JSX com a posição no código, só em desenvolvimento.
2. Uma extensão do DevTools adiciona uma barra **Rastro** na aba Elements. Ao selecionar um elemento, ela pede o rastro ao dev server.
3. O núcleo segue o valor de forma estática, com o compilador do TypeScript: variáveis, imports, chamadas de função e o que cada função chama. Quando só uma propriedade é lida, como em `const { total } = useCarrinho()`, o rastro segue só o que a função devolve nela. Quando o valor vem de uma prop, a extensão acha o pai na árvore de componentes do React na página, e o rastro continua onde o pai a passou.

## Pacotes

| Pacote | O que faz |
|---|---|
| `@rastro/core` | Análise estática do fluxo de dados: de uma posição no JSX até a árvore de origem |
| `@rastro/unplugin` | Plugin de build: marca o JSX com a posição no código e serve o rastro no dev server |
| `@rastro/extension` | Extensão do Chrome DevTools: a barra **Rastro** na aba Elements |

## Experimente

O repositório tem uma loja pequena em React em que cada valor na tela tem um rastro:

```bash
npm install
npm run dev --workspace examples/react
```

Para experimentar com o webpack, rode `npm run dev:webpack --workspace examples/react`.

Abra em `http://localhost:5173`, carregue a extensão do DevTools (abaixo) e selecione o total do pedido na aba Elements. A barra **Rastro** mostra a cadeia de `formatPrice(total)` passando por `useMemo`, `subtotal`, `discountFor` e `shippingFor`.

## Usando o plugin do Vite

```ts
// vite.config.ts
import react from "@vitejs/plugin-react";
import rastro from "@rastro/unplugin/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [rastro(), react()],
});
```

Em desenvolvimento, cada elemento HTML do JSX leva a sua posição, como `data-rastro-source="src/Preco.tsx:4:12"`, e o dev server responde com o rastro dessa posição:

```bash
curl "http://localhost:5173/__rastro/trace?file=src/Preco.tsx&line=4&column=12"
```

O JSX precisa usar o runtime automático em desenvolvimento, o padrão do Vite e do `@vitejs/plugin-react`. O endpoint só responde a pedidos de `localhost`, e o build de produção não leva nem o atributo nem o endpoint. Se o `tsconfig` do app não for `tsconfig.app.json` nem `tsconfig.json`, informe com `rastro({ tsconfig: "tsconfig.web.json" })`.

## Usando o plugin do webpack

```js
// webpack.config.js
import rastro from "@rastro/unplugin/webpack";

export default {
  mode: "development",
  plugins: [rastro()],
  // babel-loader ou swc-loader, com o runtime automático do JSX em desenvolvimento
};
```

Rode com `webpack serve`: o plugin acrescenta o endpoint ao `devServer.setupMiddlewares` e mantém os middlewares que você já tem. Com o Babel 8, ligue `developmentSourceSelf: true` no `@babel/preset-react`; sem isso, o Babel não passa a posição ao React. Se você cria o `webpack-dev-server` pelo Node, passe a ele `compiler.options.devServer`. O Next.js não é suportado: ele não usa o `webpack-dev-server` e roda o Turbopack em desenvolvimento.

## Carregando a extensão do DevTools

A extensão ainda não está na Chrome Web Store. Para usar a partir deste repositório:

1. Gere a extensão: `npm run build --workspace @rastro/extension`.
2. Abra `chrome://extensions`, ligue o **Modo do desenvolvedor** e clique em **Carregar sem compactação**.
3. Escolha a pasta `packages/extension/.output/chrome-mv3`.
4. Rode o seu app Vite com o plugin, abra-o em `localhost`, abra o DevTools e selecione um elemento na aba Elements. A barra **Rastro** fica ao lado de Styles e Computed.

Clique num arquivo para abrir aquele passo no editor, pelo middleware `/__open-in-editor` do Vite.

## Desenvolvimento

Requer Node.js 22.18+.

```bash
npm install
npm run check   # tipos, lint e testes
```

## Licença

[MIT](LICENSE)
