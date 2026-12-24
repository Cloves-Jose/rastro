# Changelog

All notable changes to Rastro are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `@rastro/unplugin/webpack`: the same plugin for webpack 5. With `webpack serve`, it tags JSX, records where each component was created and serves `/__rastro/trace` from the dev server, next to any middleware the app already sets up. Works with `babel-loader` and `swc-loader` in development; Babel 8 needs `developmentSourceSelf: true` in `@babel/preset-react`.
- `examples/react`: `npm run dev:webpack` serves the same store with webpack.
- Props are followed to the parent component that passed them. The Rastro pane reads React's component tree in the page and continues the trail in the parent, then in the grandparent, as long as the value keeps coming from props. Without React 19 in development, the pane shows props as before.
- `@rastro/unplugin`: in development, the app's `react/jsx-dev-runtime` goes through a small Rastro runtime that records where each component element was created. It is hidden from stack traces in DevTools and is not part of production builds.
- `@rastro/unplugin`: `GET /__rastro/trace` accepts `prop=` to trace the value that the element at that position passes to a prop.
- `@rastro/core`: `Analyzer.traceProp(usage, prop)` traces the value a JSX element passes to a prop: the attribute, the spreads that may override it, or `children`.

- `examples/react`: a small React store to try Rastro. Every part of the screen shows a different kind of trail, and its tests run the plugin end to end on it.
- `@rastro/extension`: Chrome DevTools extension with a **Rastro** pane in the Elements panel. It shows the trail of the selected element's value, opens each step in your editor, and is available in English and Portuguese.
- `@rastro/unplugin/protocol`: the contract between the plugin and the extension (attribute, endpoint path and response types).
- `@rastro/unplugin`: Vite plugin that tags each HTML element in JSX with `data-rastro-source="file:line:column"` during development and serves traces at `GET /__rastro/trace?file=&line=&column=`, answering only requests from `localhost`.
- `@rastro/core`: `Analyzer.invalidate(file)` re-reads a file that changed on disk in the next trace.
- `@rastro/core`: static analysis from a JSX position to the chain of functions that produce the value, covering variables, imports, project functions and their dependencies, `useState`, `useMemo`, props and `map` callbacks.

### Changed

- `@rastro/core`: reading a property follows only that property. In `const { total } = useCart()`, `cart.total` or `useCart().total`, the function shows what its `return` puts in `total` instead of everything it calls. The same goes for object and array literals, intermediate variables, nested and array destructuring and default values. When the property cannot be found, such as one that may come from a spread, the trail shows the whole value as before.
- `@rastro/unplugin`: HTML elements are tagged after the JSX compiler, from the position it passes to React, so the attribute and the parent's position always come from the same count. JSX must use the automatic runtime in development, the default in Vite; the classic runtime (`React.createElement`) is no longer tagged.
- `@rastro/core`: a prop is named the way the parent passes it: `props.price` and `{ price: p }` now show `prop price` instead of `props` and `p`.

### Fixed

- `@rastro/core`: a shorthand property (`{ price }`) is followed to the variable it refers to, instead of stopping at the property.
- `@rastro/unplugin`: HTML elements whose props the compiler builds with a call, such as Babel's `_objectSpread` for older browsers, are tagged too.
- `@rastro/unplugin`: on a line with an HTML element before a component, the parent's position points to the right column even when the file on disk is not what the browser runs, such as after a save with a syntax error.
- `@rastro/extension`: after the page re-renders, the parent of a prop is the one from the current render. Before, an element that React updated in place could show the parent's position from the previous render, such as the old line after an edit.
- `@rastro/core`: props of components written as `function` expressions, such as `memo(function Row({ item }) {...})` or `forwardRef(function Field(props, ref) {...})`, are traced as props instead of disappearing from the trail.
- `@rastro/core`: `useMemo(function () { return value; })` follows the value it returns, and the `return` of a `function` nested in a `useMemo` callback no longer counts as the memoized value.
