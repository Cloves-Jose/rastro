import type { Product } from "../catalog/products";

export interface CartLine {
    readonly product: Product;
    readonly quantity: number;
}

// From this many items on, the whole order gets the bulk discount.
const BULK_ITEMS = 3;
const BULK_DISCOUNT = 0.1;

export function lineTotal(line: CartLine): number {
    return line.product.price * line.quantity;
}

export function itemCount(lines: readonly CartLine[]): number {
    return lines.reduce((count, line) => count + line.quantity, 0);
}

export function subtotal(lines: readonly CartLine[]): number {
    return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

export function discountFor(lines: readonly CartLine[]): number {
    return itemCount(lines) >= BULK_ITEMS ? Math.round(subtotal(lines) * BULK_DISCOUNT) : 0;
}
