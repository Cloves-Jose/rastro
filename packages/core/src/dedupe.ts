import type { OriginNode } from "./origin.js";

/** O mesmo valor citado duas vezes, como em `{a + a}`, aparece uma vez só. */
export function dedupe(origins: readonly OriginNode[]): readonly OriginNode[] {
    const seen = new Map<string, OriginNode>();
    for (const origin of origins) seen.set(keyOf(origin), seen.get(keyOf(origin)) ?? origin);
    return [...seen.values()];
}

function keyOf(origin: OriginNode): string {
    const where = origin.location === undefined ? origin.module : `${origin.location.file}:${origin.location.line}:${origin.location.column}`;
    return `${origin.kind}|${origin.name}|${where}`;
}
