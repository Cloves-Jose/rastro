import { useCallback, useState } from "react";
import type { Product } from "../catalog/products";
import { itemCount, type CartLine } from "../lib/pricing";

export interface Cart {
    readonly lines: readonly CartLine[];
    readonly count: number;
    readonly add: (product: Product) => void;
    readonly remove: (product: Product) => void;
}

export function useCart(): Cart {
    const [lines, setLines] = useState<readonly CartLine[]>([]);
    const add = useCallback((product: Product) => setLines((current) => withOneMore(current, product)), []);
    const remove = useCallback((product: Product) => setLines((current) => current.filter((line) => line.product.id !== product.id)), []);
    return { lines, count: itemCount(lines), add, remove };
}

function withOneMore(lines: readonly CartLine[], product: Product): readonly CartLine[] {
    if (!lines.some((line) => line.product.id === product.id)) return [...lines, { product, quantity: 1 }];
    return lines.map((line) => (line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line));
}
