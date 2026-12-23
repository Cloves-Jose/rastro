import { useMemo, useState } from "react";
import { ProductCard } from "./product-card";
import { CATEGORIES, inCategory, PRODUCTS, type Category, type Product } from "./products";

interface CatalogProps {
    readonly onAdd: (product: Product) => void;
}

export function Catalog({ onAdd }: CatalogProps) {
    const [category, setCategory] = useState<Category>("Coffee");
    const visible = useMemo(() => inCategory(PRODUCTS, category), [category]);
    return (
        <section className="catalog">
            <nav className="categories">
                {CATEGORIES.map((name) => (
                    <button key={name} type="button" aria-pressed={name === category} onClick={() => setCategory(name)}>{name}</button>
                ))}
            </nav>
            <h2 className="category">{category}</h2>
            <ul className="products">
                {visible.map((product) => <ProductCard key={product.id} product={product} onAdd={onAdd} />)}
            </ul>
        </section>
    );
}
