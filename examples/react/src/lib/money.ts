const LOCALE = "en-US";
const CURRENCY = "USD";
const CENTS_PER_UNIT = 100;

const currency = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });

export function formatPrice(cents: number): string {
    return currency.format(cents / CENTS_PER_UNIT);
}
