import { Node, type SourceFile, type Symbol as MorphSymbol } from "ts-morph";

/**
 * Onde um nome foi declarado:
 * - `project`: no código do projeto, e por isso pode ser seguido;
 * - `external`: num pacote do node_modules;
 * - `builtin`: na biblioteca padrão do JavaScript (`toFixed`, `map`), que não interessa ao rastro;
 * - `unknown`: o compilador não sabe, como num acesso dinâmico.
 */
export type Declaration =
    | { readonly kind: "project"; readonly node: Node }
    | { readonly kind: "external"; readonly module: string }
    | { readonly kind: "builtin" }
    | { readonly kind: "unknown" };

const NODE_MODULES = "/node_modules/";
const STANDARD_LIBRARY = "/node_modules/typescript/lib/";
const TYPES_SCOPE = "@types/";

export function resolveDeclaration(name: Node): Declaration {
    const declaration = targetOf(symbolOf(name))?.getDeclarations()[0];
    if (declaration === undefined) return { kind: "unknown" };
    return classify(declaration);
}

// Em `{ preco }`, o símbolo do nome é a propriedade; o valor é a variável `preco`.
function symbolOf(name: Node): MorphSymbol | undefined {
    const shorthand = name.getParent();
    if (Node.isShorthandPropertyAssignment(shorthand) && shorthand.getNameNode() === name) return shorthand.getValueSymbol();
    return name.getSymbol();
}

function targetOf(symbol: MorphSymbol | undefined): MorphSymbol | undefined {
    if (symbol?.isAlias()) return symbol.getAliasedSymbol() ?? symbol;
    return symbol;
}

function classify(declaration: Node): Declaration {
    const file = declaration.getSourceFile();
    if (isStandardLibrary(file)) return { kind: "builtin" };
    if (file.isInNodeModules()) return { kind: "external", module: moduleOf(file.getFilePath()) };
    return { kind: "project", node: declaration };
}

function isStandardLibrary(file: SourceFile): boolean {
    return file.getFilePath().includes(STANDARD_LIBRARY);
}

/** `.../node_modules/@types/react/index.d.ts` vira `react`; `.../node_modules/@scope/pkg/x.d.ts` vira `@scope/pkg`. */
function moduleOf(filePath: string): string {
    const afterNodeModules = filePath.slice(filePath.lastIndexOf(NODE_MODULES) + NODE_MODULES.length);
    const [first = "", second = ""] = afterNodeModules.split("/");
    const name = first.startsWith("@") ? `${first}/${second}` : first;
    return name.startsWith(TYPES_SCOPE) ? name.slice(TYPES_SCOPE.length) : name;
}
