import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createAnalyzer, type Analyzer, type AnalyzerOptions, type SourceLocation } from "@rastro/core";
import type { Tracer } from "./endpoint.js";
import { originalPosition } from "./mark.js";

export interface RastroOptions {
    /**
     * O tsconfig do código do app, relativo à raiz do projeto. Sem ele, vale o primeiro que existir
     * entre `tsconfig.app.json` e `tsconfig.json`.
     */
    readonly tsconfig?: string;
}

// Num projeto criado pelo Vite, o tsconfig.json só aponta para os outros; o do app é o tsconfig.app.json.
const TSCONFIG_CANDIDATES = ["tsconfig.app.json", "tsconfig.json"];

/** O estado do plugin num dev server: a raiz do projeto e o analisador dela. */
export interface Session extends Tracer {
    readonly useRoot: (root: string) => void;
    readonly invalidate: (file: string) => void;
}

export function createSession(options: RastroOptions): Session {
    let root = process.cwd();
    let analyzer: Analyzer | undefined;
    // Só no primeiro rastro: carregar o projeto no ts-morph custa, e quem não usa a extensão não paga.
    const current = (): Analyzer => (analyzer ??= createAnalyzer(analyzerOptions(root, options)));
    return {
        root: () => root,
        useRoot: (next) => {
            root = next;
            analyzer = undefined;
        },
        trace: (position) => current().trace(position),
        traceProp: (usage, prop) => current().traceProp(unmarked(root, usage), prop),
        invalidate: (file) => analyzer?.invalidate(file),
    };
}

/** A posição que o React dá foi contada no código marcado; o analisador lê o arquivo sem a marcação. */
function unmarked(root: string, usage: SourceLocation): SourceLocation {
    const fileName = path.resolve(root, usage.file);
    if (!existsSync(fileName)) return usage;
    return originalPosition({ code: readFileSync(fileName, "utf8"), fileName, relativePath: usage.file }, usage);
}

function analyzerOptions(root: string, options: RastroOptions): AnalyzerOptions {
    const tsconfig = findTsconfig(root, options);
    return tsconfig === undefined ? { root } : { root, tsConfigFilePath: tsconfig };
}

function findTsconfig(root: string, options: RastroOptions): string | undefined {
    const candidates = options.tsconfig === undefined ? TSCONFIG_CANDIDATES : [options.tsconfig];
    return candidates.map((candidate) => path.resolve(root, candidate)).find((file) => existsSync(file));
}
