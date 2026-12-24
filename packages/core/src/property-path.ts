import { Node, type BindingElement } from "ts-morph";

/** As chaves lidas de um valor, de fora para dentro: `["totais", "soma"]` em `const { totais: { soma } } = ...`. */
export type PropertyPath = readonly string[];

export const WHOLE_VALUE: PropertyPath = [];

/** Um caminho com pelo menos uma chave. */
export type PropertyRead = readonly [string, ...string[]];

export function isPropertyRead(path: PropertyPath): path is PropertyRead {
    return path.length > 0;
}

/** A chave escrita no código; `undefined` quando é calculada, como em `{ [chave]: valor }`. */
export function propertyKey(name: Node): string | undefined {
    if (Node.isIdentifier(name) || Node.isPrivateIdentifier(name)) return name.getText();
    if (Node.isStringLiteral(name) || Node.isNumericLiteral(name) || Node.isNoSubstitutionTemplateLiteral(name)) {
        return name.getLiteralText();
    }
    return undefined;
}

/**
 * O caminho de um nome desestruturado até o valor que inicializa a desestruturação.
 * `undefined` quando uma chave é calculada ou o nome é um rest (`...resto`), que leva o objeto inteiro.
 */
export function bindingPath(binding: BindingElement): PropertyPath | undefined {
    const key = bindingKey(binding);
    if (key === undefined) return undefined;
    const outer = binding.getParentOrThrow().getParent();
    if (!Node.isBindingElement(outer)) return [key];
    const prefix = bindingPath(outer);
    if (prefix === undefined) return undefined;
    return [...prefix, key];
}

function bindingKey(binding: BindingElement): string | undefined {
    if (binding.getDotDotDotToken() !== undefined) return undefined;
    const pattern = binding.getParentOrThrow();
    if (Node.isArrayBindingPattern(pattern)) return String(pattern.getElements().indexOf(binding));
    return propertyKey(binding.getPropertyNameNode() ?? binding.getNameNode());
}
