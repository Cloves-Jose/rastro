import { USAGES_GLOBAL } from "@rastro/unplugin/protocol";

/**
 * Roda na página, dentro do script da seleção: para o elemento marcado, a posição em que cada componente acima
 * dele foi criado pelo pai, do mais próximo ao mais distante. O runtime do Rastro guarda essas posições pelas
 * props; o React liga o elemento ao componente que o criou pela fiber (`_debugOwner`).
 *
 * O React alterna entre duas cópias de cada fiber, e o elemento guarda a do render em que foi criado: a atual é a
 * que tem as props que o React pôs no elemento no último commit. Partir da outra daria o pai do render anterior.
 *
 * São internos do React em desenvolvimento, que mudam entre versões: se algo faltar ou quebrar, a lista sai
 * vazia, e as props aparecem como antes, sem o pai. A cadeia para no primeiro componente sem posição, como o
 * que o \`createRoot\` monta.
 */
export const USAGES_SCRIPT = `((element) => {
    try {
        const usages = globalThis[${JSON.stringify(USAGES_GLOBAL)}];
        if (!(usages instanceof WeakMap) || element === null) return [];
        const keyOf = (prefix) => Object.keys(element).find((name) => name.startsWith(prefix));
        const fiber = element[keyOf("__reactFiber$")];
        if (fiber === undefined) return [];
        const props = element[keyOf("__reactProps$")];
        const current = fiber.alternate !== null && fiber.alternate.memoizedProps === props ? fiber.alternate : fiber;
        const found = [];
        for (let owner = current._debugOwner; owner; owner = owner._debugOwner) {
            const usage = usages.get(owner.memoizedProps);
            if (usage === undefined) break;
            found.push(usage);
        }
        return found;
    } catch {
        return [];
    }
})`;
