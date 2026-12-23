import { formatPrice } from "../lib/money";
import type { Product } from "./products";

interface ProductCardProps {
    readonly product: Product;
    readonly onAdd: (product: Product) => void;
}

export function ProductCard({ product, onAdd }: ProductCardProps) {
    return (
        <li className="card">
            <h3>{product.name}</h3>
            <p className="price">{formatPrice(product.price)}</p>
            <button type="button" onClick={() => onAdd(product)}>Add to cart</button>
        </li>
    );
}
