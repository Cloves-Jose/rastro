# Changelog

All notable changes to Rastro are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `examples/react`: a small React store to try Rastro. Every part of the screen shows a different kind of trail, and its tests run the plugin end to end on it.
- `@rastro/extension`: Chrome DevTools extension with a **Rastro** pane in the Elements panel. It shows the trail of the selected element's value, opens each step in your editor, and is available in English and Portuguese.
- `@rastro/unplugin/protocol`: the contract between the plugin and the extension (attribute, endpoint path and response types).
- `@rastro/unplugin`: Vite plugin that tags each HTML element in JSX with `data-rastro-source="file:line:column"` during development and serves traces at `GET /__rastro/trace?file=&line=&column=`, answering only requests from `localhost`.
- `@rastro/core`: `Analyzer.invalidate(file)` re-reads a file that changed on disk in the next trace.
- `@rastro/core`: static analysis from a JSX position to the chain of functions that produce the value, covering variables, imports, project functions and their dependencies, `useState`, `useMemo`, props and `map` callbacks.

### Fixed

- `@rastro/core`: props of components written as `function` expressions, such as `memo(function Row({ item }) {...})` or `forwardRef(function Field(props, ref) {...})`, are traced as props instead of disappearing from the trail.
- `@rastro/core`: `useMemo(function () { return value; })` follows the value it returns, and the `return` of a `function` nested in a `useMemo` callback no longer counts as the memoized value.
