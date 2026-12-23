import { USAGES_GLOBAL } from "@rastro/unplugin/protocol";

/**
 * Roda na página, dentro do script da seleção: para o elemento marcado, a posição em que cada componente acima
 * dele foi criado pelo pai, do mais próximo ao mais distante. O runtime do Rastro guarda essas posições pelas
 * props; o React liga o elemento ao componente que o criou pela fiber (`_debugOwner`).
 *
 * São internos do React em desenvolvimento, que mudam entre versões: se algo faltar ou quebrar, a lista sai
 * vazia, e as props aparecem como antes, sem o pai. A cadeia para no primeiro componente sem posição, como o
 * que o \`createRoot\` monta.
 */
export const USAGES_SCRIPT = `((element) => {
    try {
        const usages = globalThis[${JSON.stringify(USAGES_GLOBAL)}];
        if (!(usages instanceof WeakMap) || element === null) return [];
        const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
        const found = [];
        for (let owner = key === undefined ? null : element[key]._debugOwner; owner; owner = owner._debugOwner) {
            const usage = usages.get(owner.memoizedProps);
            if (usage === undefined) break;
            found.push(usage);
        }
        return found;
    } catch {
        return [];
    }
})`;
