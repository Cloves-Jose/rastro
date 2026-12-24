# Plugin de build

## Contexto

A extensão do DevTools vê o DOM; o núcleo precisa de `arquivo:linha:coluna`. O plugin de build liga os dois: marca o DOM com a posição no código e serve o rastro a partir do dev server.

## Decisão

- **unplugin, com o Vite e o webpack.** A marcação, a troca do runtime e a invalidação usam hooks universais (`transform`, `resolveId`, `load`, `watchChange`); a raiz do projeto e o endpoint usam um hook de cada bundler.
- **No webpack, o endpoint entra pelo `devServer.setupMiddlewares` da configuração**, na frente dos middlewares que o app já tinha, e a raiz é o `context` do compilador. O `webpack serve` lê essas opções depois de aplicar os plugins. Quem cria o `webpack-dev-server` pela API do Node precisa passar a ele as opções da configuração (`compiler.options.devServer`).
- **Só no dev server.** No Vite, por `apply: "serve"`. No webpack, o build de produção não usa o `jsxDEV`: não há o que marcar nem que runtime trocar, e não há dev server para o endpoint. Com 400 arquivos, o plugin não mudou o tempo do build de produção.
- **Só elementos HTML são marcados**, com `data-rastro-source="src/App.tsx:12:5"`, a posição da abertura da tag. Um componente não necessariamente repassa a prop até o DOM. O atributo vem antes das outras props, para que um `{...props}` do código o substitua.
- **Dois plugins, um de cada lado do compilador do JSX.** O que marca roda depois (`enforce: "post"`): põe o atributo nas chamadas `jsxDEV` dos elementos HTML, com a posição que o compilador passou a elas, a mesma que o runtime do Rastro guarda para os componentes ([runtime](runtime.md#a-coluna-do-compilador)). O que troca o runtime roda antes (`enforce: "pre"`), porque o resolvedor do bundler mandaria o import do JSX direto para o React.
- **As chamadas são reconhecidas pela forma, não pelo nome**, que muda entre compiladores (`_jsxDEV`, `_runtime.jsxDEV`, `(0, module.jsxDEV)`): o tipo é uma string, e o quinto argumento tem `lineNumber` e `columnNumber`. Vale para o oxc, o Babel e o SWC. O parser é o do TypeScript que o ts-morph já traz: um parser só no projeto.
- **Props montadas por uma chamada viram um spread.** O Babel para navegadores antigos, e o Babel 7 sempre que há spread, monta as props com `_objectSpread(...)`; a marcação as envolve num objeto, `{ "data-rastro-source": ..., ..._objectSpread(...) }`, com o atributo antes, como nos outros casos.
- **O Babel 8 precisa de `developmentSourceSelf: true`** no `@babel/preset-react`: sem isso, ele não passa a posição ao `jsxDEV`, e não há o que marcar nem que guardar para as props.
- **O `resolveId` e o `load` só olham os ids do runtime.** No webpack, um hook sem filtro vira um loader em todo módulo, e o webpack passa a ler como JavaScript até o CSS que ele mesmo trataria.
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
- O Next.js: tem servidor próprio, sem o `webpack-dev-server`, e usa o Turbopack em desenvolvimento, que o unplugin não suporta ([escopo](escopo.md)).
- O Create React App sem `craco` ou `eject`: o `react-scripts` cria o dev server pela API do Node, com opções próprias, e a configuração do webpack não fica com o app.
- Outros bundlers, como o Rspack, quando alguém pedir.
