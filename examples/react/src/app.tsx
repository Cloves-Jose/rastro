import { CartList } from "./cart/cart-list";
import { useCart } from "./cart/use-cart";
import { Catalog } from "./catalog/catalog";
import { OrderSummary } from "./checkout/order-summary";

export function App() {
    const { lines, count, add, remove } = useCart();
    return (
        <div className="store">
            <header className="header">
                <h1>Rastro Store</h1>
                <span className="cart-count">{count} in cart</span>
            </header>
            <main className="layout">
                <Catalog onAdd={add} />
                <section className="checkout">
                    <CartList lines={lines} onRemove={remove} />
                    <OrderSummary lines={lines} />
                </section>
            </main>
        </div>
    );
}
