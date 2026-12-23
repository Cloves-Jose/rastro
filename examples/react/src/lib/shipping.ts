import { subtotal, type CartLine } from "./pricing";

export const SHIPPING_METHODS = ["standard", "express"] as const;

export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

const FREE_SHIPPING_FROM = 5000;
const STANDARD_RATE = 590;
const EXPRESS_RATE = 1490;

const rates: Record<ShippingMethod, (lines: readonly CartLine[]) => number> = {
    standard: (lines) => (subtotal(lines) >= FREE_SHIPPING_FROM ? 0 : STANDARD_RATE),
    express: () => EXPRESS_RATE,
};

// The rate is picked by key at runtime: static analysis cannot tell which one runs.
export function shippingFor(method: ShippingMethod, lines: readonly CartLine[]): number {
    return lines.length === 0 ? 0 : rates[method](lines);
}
