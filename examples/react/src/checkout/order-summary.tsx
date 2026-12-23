import { useMemo, useState } from "react";
import { formatPrice } from "../lib/money";
import { discountFor, subtotal, type CartLine } from "../lib/pricing";
import { SHIPPING_METHODS, shippingFor, type ShippingMethod } from "../lib/shipping";
import { CouponField } from "./coupon-field";

interface OrderSummaryProps {
    readonly lines: readonly CartLine[];
}

export function OrderSummary({ lines }: OrderSummaryProps) {
    const [method, setMethod] = useState<ShippingMethod>("standard");
    const total = useMemo(() => subtotal(lines) - discountFor(lines) + shippingFor(method, lines), [lines, method]);
    return (
        <aside className="summary">
            <h2>Order summary</h2>
            <select value={method} onChange={(event) => setMethod(event.target.value as ShippingMethod)}>
                {SHIPPING_METHODS.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <p className="shipping">Shipping: {formatPrice(shippingFor(method, lines))}</p>
            <p className="total">Total: {formatPrice(total)}</p>
            <CouponField label="Coupon code" />
        </aside>
    );
}
