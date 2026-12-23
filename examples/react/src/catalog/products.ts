export const CATEGORIES = ["Coffee", "Tea", "Gear"] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Product {
    readonly id: string;
    readonly name: string;
    readonly category: Category;
    /** In cents, so sums never drift. */
    readonly price: number;
}

export const PRODUCTS: readonly Product[] = [
    { id: "espresso-beans", name: "Espresso beans", category: "Coffee", price: 1890 },
    { id: "filter-roast", name: "Filter roast", category: "Coffee", price: 1650 },
    { id: "green-tea", name: "Green tea", category: "Tea", price: 990 },
    { id: "earl-grey", name: "Earl grey", category: "Tea", price: 1150 },
    { id: "pour-over", name: "Pour-over dripper", category: "Gear", price: 2900 },
    { id: "hand-grinder", name: "Hand grinder", category: "Gear", price: 6400 },
];

export function inCategory(products: readonly Product[], category: Category): readonly Product[] {
    return products.filter((product) => product.category === category);
}
