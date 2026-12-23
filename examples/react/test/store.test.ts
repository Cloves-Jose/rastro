import type { SourceLocation, TraceResult } from "@rastro/core";
import { formatSource, TRACE_PATH } from "@rastro/unplugin/protocol";
import type { ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { lines, positionOf, render, startDevServer } from "./support/dev-server.js";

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

describe("a loja de exemplo com o dev server do Vite", () => {
    let server: ViteDevServer;
    let origin: string;

    beforeAll(async () => {
        ({ server, origin } = await startDevServer());
    });
    afterAll(() => server.close());

    test.each(CASES)("$name", async ({ file, element, trail }) => {
        const position = positionOf(file, element);

        expect(await servedModule(origin, file)).toContain(JSON.stringify(formatSource(position)));
        expect(render(await traceOf(origin, position))).toBe(trail);
    });
});

async function servedModule(origin: string, file: string): Promise<string> {
    return (await fetch(new URL(file, `${origin}/`))).text();
}

async function traceOf(origin: string, position: SourceLocation): Promise<TraceResult> {
    const url = new URL(TRACE_PATH, origin);
    url.search = new URLSearchParams({ file: position.file, line: String(position.line), column: String(position.column) }).toString();
    return (await fetch(url)).json() as Promise<TraceResult>;
}
