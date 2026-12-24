# Análise estática

## Contexto

O núcleo recebe `arquivo:linha:coluna` e devolve a cadeia de origem do valor que o JSX mostra nesse ponto.

## Decisão

- **ts-morph sobre a API do compilador do TypeScript.** Ela resolve imports, re-exports e os aliases do `tsconfig` como o build. O ts-morph traz a própria cópia do compilador (6.x), porque o TypeScript 7, que o projeto usa para checar os tipos, é nativo e não expõe a API em JavaScript.
- **O clique escolhe a expressão mais próxima.** Numa expressão `{...}`, vale ela; num elemento, as expressões filhas diretas (o texto que ele mostra) e, sem elas, as dos atributos.
- **Cada nó do rastro é uma origem:** variável (seguida até a inicialização), função do projeto (com as funções que ela chama, em qualquer ponto do corpo), estado, prop, pacote externo ou chamada não resolvida.
- **Uma propriedade lida segue só a propriedade.** Em `const { total } = useCarrinho()`, `carrinho.total` ou `useCarrinho().total`, a função aparece com o que o `return` dela põe em `total`, e não com tudo o que ela chama. Vale para qualquer função do projeto, hook ou não, e para objetos e arrays literais, variáveis intermediárias, desestruturação aninhada (`{ totais: { soma } }`) e por índice (`[aberto]`). O valor padrão (`{ total = 0 }`) também entra como origem.
- **Quando o caminho se perde, vale o valor inteiro.** Uma propriedade que pode vir de um spread, uma chave calculada, um rest (`...resto`), um parâmetro ou um valor de pacote externo trazem a expressão inteira: o rastro fica mais longo, mas não perde uma origem nem inventa uma.
- **Os argumentos de uma chamada continuam no rastro**, mesmo quando só uma propriedade do retorno é lida, porque a análise não liga um parâmetro da função ao argumento passado.
- **A biblioteca padrão é omitida.** `toFixed` ou `reduce` não dizem nada sobre a origem; o objeto em que foram chamados, sim, e é seguido.
- **Props param no componente.** A análise estática não sabe qual pai renderizou o componente; isso se resolve em runtime, lendo a árvore do React na página ([runtime](runtime.md)). A prop leva o nome que o pai usa: `prop valor` em `{ valor: v }` e em `props.valor`.
- **O valor que o pai passa a uma prop** (`traceProp`) é o atributo com o nome dela e os spreads que vêm depois dele, porque podem substituí-lo; sem o atributo, todos os spreads. `children` são as expressões entre as tags.
- **Parâmetros de callbacks de métodos** (`itens.map((item) => ...)`) são seguidos até o objeto do método (`itens`).
- **Recursões e cadeias longas são cortadas** e marcadas com `cut`: `cycle` quando a função reaparece no mesmo ramo, `depth` depois de `MAX_DEPTH` níveis.
- **Num projeto em disco, o arquivo clicado é relido a cada rastro**, porque o dev continua editando. Os outros arquivos são relidos quando o plugin de build avisa que mudaram (`invalidate`).

## Limites conhecidos

- O setter do `useState` não é seguido: quem muda o estado só aparece em runtime.
- Um parâmetro não é ligado ao argumento da chamada: em `useDobro(base)`, `base` aparece ao lado da função, e não dentro dela no ponto em que o parâmetro é usado.
- Chamadas dinâmicas (`handlers[tipo]()`) aparecem como `unresolved`: melhor mostrar a dúvida do que errar com confiança.
