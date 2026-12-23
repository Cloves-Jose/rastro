import { createUnplugin, type UnpluginFactory } from "unplugin";
import type { Plugin as VitePlugin } from "vite";
import { createTraceMiddleware } from "./endpoint.js";
import { loadJsxSource, resolveJsxRuntime } from "./jsx-source.js";
import { markJsx, type Marked } from "./mark.js";
import { relativeToRoot } from "./paths.js";
import { createSession, type RastroOptions, type Session } from "./session.js";

const JSX_FILE = /\.[jt]sx$/;
const DEPENDENCY = /[\\/]node_modules[\\/]/;

export const unpluginFactory: UnpluginFactory<RastroOptions | undefined> = (options = {}) => {
    const session = createSession(options);
    return {
        name: "rastro",
        // Antes da transformação do JSX, para que as posições sejam as do código que o dev escreveu.
        enforce: "pre",
        transform: {
            filter: { id: { include: JSX_FILE, exclude: DEPENDENCY } },
            handler: (code, id) => mark(session, code, id),
        },
        resolveId: (id, importer) => resolveJsxRuntime(id, importer),
        load: (id) => loadJsxSource(id),
        watchChange: (id) => session.invalidate(id),
        vite: viteHooks(session),
    };
};

function viteHooks(session: Session): Partial<VitePlugin> {
    return {
        // Só no dev server: o build de produção não leva o atributo nem o endpoint.
        apply: "serve",
        configResolved: (config) => session.useRoot(config.root),
        configureServer: (server) => {
            server.middlewares.use(createTraceMiddleware(session));
        },
    };
}

function mark(session: Session, code: string, id: string): Marked | undefined {
    const relativePath = relativeToRoot(session.root(), id);
    // Fora da raiz não haveria rastro: o endpoint recusa esses caminhos.
    if (relativePath === undefined) return undefined;
    return markJsx({ code, fileName: id, relativePath });
}

export const rastro = createUnplugin(unpluginFactory);
