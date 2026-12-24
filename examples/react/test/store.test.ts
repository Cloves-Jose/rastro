import type { SourceLocation, TraceResult } from "@rastro/core";
import { formatSource, PROP_PARAM, TRACE_PATH } from "@rastro/unplugin/protocol";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { lines, positionOf, render, VITE, WEBPACK, type Bundler, type DevServer } from "./support/dev-server.js";

// Cada caso é um elemento da loja: o plugin precisa tê-lo marcado, e o endpoint devolve o rastro dele.
const CASES: readonly { readonly name: string; readonly file: string; readonly element: string; readonly trail: string }[] = [
    {
        name: "o preço de um produto: prop e função importada",
        file: "src/catalog/product-card.tsx",
        element: `<p className="price">`,
        trail: lines(
            "expression {formatPrice(product.price)} @src/catalog/product-card.tsx:13",
            "  function formatPrice() @src/lib/money.ts:7",
            "  prop product @src/catalog/product-card.tsx:9",
        ),
    },
    {
        name: "o nome de uma categoria: callback do map",
        file: "src/catalog/catalog.tsx",
        element: `<button key={name}`,
        trail: lines(
            "expression {name} @src/catalog/catalog.tsx:16",
            "  variable name @src/catalog/catalog.tsx:15",
            "    variable CATEGORIES @src/catalog/products.ts:1",
        ),
    },
    {
        name: "a categoria escolhida: useState",
        file: "src/catalog/catalog.tsx",
        element: `<h2 className="category">`,
        trail: lines(
            "expression {category} @src/catalog/catalog.tsx:19",
            "  state category @src/catalog/catalog.tsx:10",
        ),
    },
    {
        name: "o total de uma linha do carrinho: componente no memo",
        file: "src/cart/cart-list.tsx",
        element: `<span className="line-total">`,
        trail: lines(
            "expression {formatPrice(lineTotal(line))} @src/cart/cart-list.tsx:31",
            "  function formatPrice() @src/lib/money.ts:7",
            "  function lineTotal() @src/lib/pricing.ts:12",
            "  prop line @src/cart/cart-list.tsx:26",
        ),
    },
    {
        name: "o rótulo do cupom: componente no forwardRef",
        file: "src/checkout/coupon-field.tsx",
        element: `<label htmlFor={id}>`,
        trail: lines(
            "expression {label} @src/checkout/coupon-field.tsx:12",
            "  prop label @src/checkout/coupon-field.tsx:8",
        ),
    },
    {
        name: "o total do pedido: useMemo e as funções de preço",
        file: "src/checkout/order-summary.tsx",
        element: `<p className="total">`,
        trail: lines(
            "expression {formatPrice(total)} @src/checkout/order-summary.tsx:21",
            "  function formatPrice() @src/lib/money.ts:7",
            "  variable total @src/checkout/order-summary.tsx:13",
            "    function subtotal() @src/lib/pricing.ts:20",
            "      function lineTotal() @src/lib/pricing.ts:12",
            "    prop lines @src/checkout/order-summary.tsx:11",
            "    function discountFor() @src/lib/pricing.ts:24",
            "      function itemCount() @src/lib/pricing.ts:16",
            "      function subtotal() @src/lib/pricing.ts:20",
            "        function lineTotal() @src/lib/pricing.ts:12",
            "    function shippingFor() @src/lib/shipping.ts:17",
            "      unresolved rates[method]() @src/lib/shipping.ts:18",
            "    state method @src/checkout/order-summary.tsx:12",
        ),
    },
    {
        name: "o frete: a tarifa escolhida em runtime fica não resolvida",
        file: "src/checkout/order-summary.tsx",
        element: `<p className="shipping">`,
        trail: lines(
            "expression {formatPrice(shippingFor(method, lines))} @src/checkout/order-summary.tsx:20",
            "  function formatPrice() @src/lib/money.ts:7",
            "  function shippingFor() @src/lib/shipping.ts:17",
            "    unresolved rates[method]() @src/lib/shipping.ts:18",
            "  state method @src/checkout/order-summary.tsx:12",
            "  prop lines @src/checkout/order-summary.tsx:11",
        ),
    },
    {
        name: "o contador do carrinho: hook desestruturado aparece inteiro",
        file: "src/app.tsx",
        element: `<span className="cart-count">`,
        trail: lines(
            "expression {count} @src/app.tsx:12",
            "  variable count @src/app.tsx:7",
            "    function useCart() @src/cart/use-cart.ts:12",
            "      external useState() (react)",
            "      external useCallback() (react)",
            "      function withOneMore() @src/cart/use-cart.ts:19",
            "      function itemCount() @src/lib/pricing.ts:16",
        ),
    },
];

// Cada caso é um componente que recebe uma prop: a posição vem do código que o navegador recebe, como o React a daria.
const PROP_CASES: readonly { readonly name: string; readonly file: string; readonly component: string; readonly prop: string; readonly trail: string }[] = [
    {
        name: "o produto de um card vem da lista filtrada pela categoria",
        file: "src/catalog/catalog.tsx",
        component: "ProductCard",
        prop: "product",
        trail: lines(
            "expression {product} @src/catalog/catalog.tsx:21",
            "  variable product @src/catalog/catalog.tsx:21",
            "    variable visible @src/catalog/catalog.tsx:11",
            "      function inCategory() @src/catalog/products.ts:22",
            "      variable PRODUCTS @src/catalog/products.ts:13",
            "      state category @src/catalog/catalog.tsx:10",
        ),
    },
    {
        name: "a linha do carrinho, num componente no memo, vem das linhas que o pai recebe",
        file: "src/cart/cart-list.tsx",
        component: "CartRow",
        prop: "line",
        trail: lines(
            "expression {line} @src/cart/cart-list.tsx:15",
            "  variable line @src/cart/cart-list.tsx:15",
            "    prop lines @src/cart/cart-list.tsx:11",
        ),
    },
    {
        name: "o rótulo do cupom, num componente no forwardRef, é um texto fixo",
        file: "src/checkout/order-summary.tsx",
        component: "CouponField",
        prop: "label",
        trail: `expression "Coupon code" @src/checkout/order-summary.tsx:22`,
    },
];

describe.each([VITE, WEBPACK])("a loja de exemplo com o dev server do $name", (bundler) => {
    const server = devServerOf(bundler);

    test.each(CASES)("$name", async ({ file, element, trail }) => {
        const position = positionOf(file, element);

        expect(await server().codeOf(file)).toContain(JSON.stringify(formatSource(position)));
        expect(render(await traceOf(server().origin, position))).toBe(trail);
    });

    test.each(PROP_CASES)("pelo componente pai, $name", async ({ file, component, prop, trail }) => {
        const usage = usageIn(await server().codeOf(file), file, component);

        expect(render(await traceOf(server().origin, usage, prop))).toBe(trail);
    });
});

describe("o runtime do JSX do Rastro no dev server do Vite", () => {
    const server = devServerOf(VITE);

    test("o código do app usa o runtime do Rastro, escondido das pilhas no DevTools", async () => {
        const runtime = await server().codeOf("@id/__x00__rastro:jsx-dev-runtime");

        expect(await server().codeOf("src/app.tsx")).toContain(`from "/@id/__x00__rastro:jsx-dev-runtime"`);
        expect(inlineSourceMap(runtime)).toMatchObject({ x_google_ignoreList: [0] });
    });
});

/** Sobe o dev server antes dos testes do bloco e o fecha depois. */
function devServerOf(bundler: Bundler): () => DevServer {
    let server: DevServer | undefined;
    beforeAll(async () => {
        server = await bundler.start();
    });
    afterAll(() => server?.close());
    return () => {
        if (server === undefined) throw new Error(`o dev server do ${bundler.name} não subiu`);
        return server;
    };
}

async function traceOf(origin: string, position: SourceLocation, prop?: string): Promise<TraceResult> {
    const url = new URL(TRACE_PATH, origin);
    url.search = new URLSearchParams({ file: position.file, line: String(position.line), column: String(position.column) }).toString();
    if (prop !== undefined) url.searchParams.set(PROP_PARAM, prop);
    return (await fetch(url)).json() as Promise<TraceResult>;
}

/** Onde o compilador diz ao React que o componente foi criado: os argumentos do `jsxDEV` no módulo servido. */
function usageIn(code: string, file: string, component: string): SourceLocation {
    // No webpack, um componente importado vem com o nome do módulo na frente (`_card__WEBPACK_IMPORTED_MODULE_1__.Card`).
    const match = new RegExp(`jsxDEV\\)?\\((?:[\\w$]+\\.)?${component}, [\\s\\S]*?lineNumber: (\\d+),\\s*columnNumber: (\\d+)`).exec(code);
    if (match === null) throw new Error(`${component} não é criado em ${file}`);
    return { file, line: Number(match[1]), column: Number(match[2]) };
}

function inlineSourceMap(code: string): unknown {
    const encoded = /sourceMappingURL=data:application\/json;base64,(\S+)/.exec(code)?.[1] ?? "";
    return JSON.parse(Buffer.from(encoded, "base64").toString());
}
