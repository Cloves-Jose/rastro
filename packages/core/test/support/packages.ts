// Declarações mínimas dos pacotes que os exemplos importam, como se estivessem no node_modules.
export const REACT_TYPES = `
export function useState<T>(initial: T): [T, (value: T) => void];
export function useReducer<S, A>(reducer: (state: S, action: A) => S, initial: S): [S, (action: A) => void];
export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
export function useCallback<T>(callback: T, deps: readonly unknown[]): T;
export function memo<T>(component: T): T;
export function forwardRef<T>(render: T): T;
`;

export const DATE_FNS_TYPES = `
export function format(date: Date, pattern: string): string;
`;

export const PACKAGES = {
    "node_modules/react/index.d.ts": REACT_TYPES,
    "node_modules/react/package.json": `{ "name": "react", "types": "index.d.ts" }`,
    "node_modules/date-fns/index.d.ts": DATE_FNS_TYPES,
    "node_modules/date-fns/package.json": `{ "name": "date-fns", "types": "index.d.ts" }`,
};
