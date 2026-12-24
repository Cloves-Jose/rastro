# Plugin de build

## Contexto

A extensão do DevTools vê o DOM; o núcleo precisa de `arquivo:linha:coluna`. O plugin de build liga os dois: marca o DOM com a posição no código e serve o rastro a partir do dev server.

## Decisão

- **unplugin, começando pelo Vite.** A marcação e a invalidação usam hooks universais (`transform`, `watchChange`), que valem para os outros bundlers; o endpoint usa o `configureServer` do Vite, e cada bundler novo vai precisar do seu.
- **Só no dev server** (`apply: "serve"`): o build de produção não leva o atributo nem o endpoint.
- **Só elementos HTML são marcados**, com `data-rastro-source="src/App.tsx:12:5"`, a posição da abertura da tag. Um componente não necessariamente repassa a prop até o DOM. O atributo vem antes das outras props, para que um `{...props}` do código o substitua.
- **Dois plugins, um de cada lado do compilador do JSX.** O que marca roda depois (`enforce: "post"`): põe o atributo nas chamadas `jsxDEV` dos elementos HTML, com a posição que o compilador passou a elas, a mesma que o runtime do Rastro guarda para os componentes ([runtime](runtime.md#a-coluna-do-compilador)). O que troca o runtime roda antes (`enforce: "pre"`), porque o resolvedor do bundler mandaria o import do JSX direto para o React.
- **As chamadas são reconhecidas pela forma, não pelo nome**, que muda entre compiladores (`_jsxDEV`, `_runtime.jsxDEV`): o tipo é uma string, as props são um objeto, e o quinto argumento tem `lineNumber` e `columnNumber`. O parser é o do TypeScript que o ts-morph já traz: um parser só no projeto.
- **Arquivos fora da raiz e do `node_modules` não são marcados**: o endpoint não responderia sobre eles.
- **O endpoint é `GET /__rastro/trace?file=&line=&column=`** e devolve o `TraceResult` do núcleo em JSON. Um pedido mal formado recebe `400` com `{ kind: "invalid-request", reason }`.
- **O analisador é criado no primeiro rastro**, com o `tsconfig` da opção, ou o primeiro que existir entre `tsconfig.app.json` (o do código do app num projeto criado pelo Vite) e `tsconfig.json`.
- **O watcher do bundler invalida os arquivos no analisador**, para que o rastro acompanhe a edição dos arquivos importados.
- **O `react/jsx-dev-runtime` do app passa pelo runtime do Rastro**, um módulo virtual que guarda a posição de cada componente para a extensão ([runtime](runtime.md)). O próprio runtime do Rastro importa o do React. No build de produção o JSX usa o `react/jsx-runtime`, que não é tocado.
- **O endpoint aceita `prop=`**: com ele, o rastro é o do valor que o elemento na posição passa à prop.

## Segurança

O endpoint expõe o mapa do código-fonte, então só responde à própria máquina:

- O endereço do outro lado da conexão precisa ser de loopback (`127.0.0.1`, `::1`); senão, `403`.
- O cabeçalho `Host` precisa ser `localhost`, `127.0.0.1` ou `[::1]`: sem isso, uma página de fora leria a resposta por DNS rebinding.
- O arquivo pedido precisa estar dentro da raiz do projeto.
- O endpoint não envia cabeçalhos CORS: outras origens no navegador não leem a resposta. A extensão vai chegar a ele pelas `host_permissions`.

## Fica de fora

- Marcar o lugar onde um componente é usado: o atributo chegaria às props do componente, e um `{...props}` o levaria ao DOM com a posição errada. A posição vem do runtime do JSX.
- O runtime clássico do JSX (`React.createElement`): o compilador não passa a posição, e não há o que marcar ([escopo](escopo.md)).
- O endpoint no webpack: entra na etapa dele no roteiro. Outros bundlers, quando alguém pedir.
