import { memo } from "react";
import type { Product } from "../catalog/products";
import { formatPrice } from "../lib/money";
import { lineTotal, type CartLine } from "../lib/pricing";

interface CartListProps {
    readonly lines: readonly CartLine[];
    readonly onRemove: (product: Product) => void;
}

export function CartList({ lines, onRemove }: CartListProps) {
    if (lines.length === 0) return <p className="empty">Your cart is empty.</p>;
    return (
        <ul className="cart">
            {lines.map((line) => <CartRow key={line.product.id} line={line} onRemove={onRemove} />)}
        </ul>
    );
}

interface CartRowProps {
    readonly line: CartLine;
    readonly onRemove: (product: Product) => void;
}

// memo keeps the other rows from re-rendering when one quantity changes.
const CartRow = memo(function CartRow({ line, onRemove }: CartRowProps) {
    return (
        <li className="cart-row">
            <span className="quantity">{line.quantity}×</span>
            <span>{line.product.name}</span>
            <span className="line-total">{formatPrice(lineTotal(line))}</span>
            <button type="button" onClick={() => onRemove(line.product)}>Remove</button>
        </li>
    );
});
