# Roteiro

Cada etapa termina com `npm run check` verde e algo que se possa demonstrar.

## v0.1: React no Chrome

- [x] **1. Núcleo de análise para JSX** (`@rastro/core`): de `arquivo:linha:coluna` até a cadeia de origem. Cobre variáveis, imports, funções e o que elas consomem, `useState`, `useMemo`, props e callbacks de `map`.
- [x] **2. Plugin de build** (`@rastro/unplugin`): marca cada elemento do JSX com a posição no código, só em desenvolvimento, e expõe no dev server um endpoint que chama o núcleo. Começa pelo Vite. O endpoint só responde em `localhost`.
- [x] **3. Extensão do DevTools** (`@rastro/extension`, com WXT): uma barra lateral na aba Elements que mostra o rastro do elemento selecionado (`$0`) e abre cada passo no editor.
- [ ] **4. App de exemplo em React** (`examples/react`): uma loja pequena para demonstrar e testar de ponta a ponta.

## v0.2: segundo framework

- [ ] **5. Vue SFC**: extrair as expressões do `<template>` com `@vue/compiler-sfc` e reaproveitar a análise de TypeScript do `<script setup>`.
- [ ] **6. Adapters de runtime** (`@rastro/react`, `@rastro/vue`): resolver de qual componente pai veio uma prop, lendo a árvore do framework na página.
- [ ] **7. App de exemplo em Vue** e suporte ao webpack pelo unplugin.

## Depois

Registradas em [escopo](decisoes/escopo.md): Svelte e Solid, estado global (Redux, Zustand, React Query), o caminho até a requisição HTTP, um painel próprio no DevTools, um servidor MCP para agentes de IA e uma extensão do VS Code com o mapa das funções.
