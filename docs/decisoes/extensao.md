# Extensão do DevTools

## Contexto

O dev investiga um valor errado na aba Elements. É ali que o rastro precisa aparecer, ao lado de Styles e Computed, a partir do elemento selecionado.

## Decisão

- **WXT, Manifest V3, Chrome primeiro.** A extensão é uma barra lateral na aba Elements (`createSidebarPane`), criada pela página de DevTools. A página da barra usa as APIs `chrome.devtools` diretamente: não há background nem content script.
- **A posição vem do DOM.** A cada mudança de seleção e a cada navegação, um `inspectedWindow.eval` lê o `data-rastro-source` de `$0` e a origem da página. Um nó de texto vale pelo elemento pai. Um elemento sem posição, como o de uma biblioteca, vale pelo ancestral marcado mais próximo, e a barra avisa disso.
- **Só pergunta a `localhost`.** Numa página de outra origem, a barra explica o motivo e não faz o pedido. As `host_permissions` (`http://localhost/*`, `http://127.0.0.1/*`, todas as portas) dispensam CORS no endpoint.
- **Só vale a resposta da seleção mais recente**: se a seleção muda enquanto o dev server responde, a resposta antiga é descartada.
- **Cada passo abre em dois lugares**: na aba Sources, com `openResource` na URL em que o Vite serve o arquivo, e no editor, pelo `/__open-in-editor` que o Vite já tem.
- **DOM com TypeScript, sem framework de UI**: a barra é uma árvore pequena. As cores seguem o tema do DevTools.
- **Textos em inglês e português**, pelo `chrome.i18n`. Os nomes do rastro aparecem como vieram do núcleo.
- **O `chrome.devtools` fica atrás de uma interface (`DevtoolsHost`)**, que os testes trocam por uma imitação. O Chrome não roda no CI: automatizar a aba Elements com uma extensão carregada é frágil.

## Limites conhecidos

- O `/__open-in-editor` do Vite resolve o caminho a partir do `process.cwd()`: se o dev server roda fora da raiz do projeto, o editor abre o arquivo errado. Outros bundlers não têm esse middleware.
- `[::1]` não está nas `host_permissions`: um app aberto por IPv6 aparece como dev server sem resposta.
- A barra não abre na aba Sources um arquivo que a página não carregou.
