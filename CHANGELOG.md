# Changelog

All notable changes to Rastro are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `@rastro/unplugin`: Vite plugin that tags each HTML element in JSX with `data-rastro-source="file:line:column"` during development and serves traces at `GET /__rastro/trace?file=&line=&column=`, answering only requests from `localhost`.
- `@rastro/core`: `Analyzer.invalidate(file)` re-reads a file that changed on disk in the next trace.
- `@rastro/core`: static analysis from a JSX position to the chain of functions that produce the value, covering variables, imports, project functions and their dependencies, `useState`, `useMemo`, props and `map` callbacks.
