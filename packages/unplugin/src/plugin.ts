import { createUnplugin, type UnpluginFactory, type UnpluginOptions } from "unplugin";
import type { Plugin as VitePlugin } from "vite";
import { createTraceMiddleware } from "./endpoint.js";
import { loadJsxSource, resolveJsxRuntime } from "./jsx-source.js";
import { markJsx, type Marked } from "./mark.js";
import { relativeToRoot } from "./paths.js";
import { createSession, type RastroOptions, type Session } from "./session.js";

const JSX_FILE = /\.[jt]sx$/;
const DEPENDENCY = /[\\/]node_modules[\\/]/;
// O build de produção não leva o atributo, o runtime do Rastro nem o endpoint.
const DEV_SERVER_ONLY: Partial<VitePlugin> = { apply: "serve" };

// Dois plugins, porque cada metade precisa de um lado do compilador do JSX.
export const unpluginFactory: UnpluginFactory<RastroOptions | undefined, true> = (options = {}) => {
    const session = createSession(options);
    return [runtimePlugin(session), markPlugin(session)];
};

function runtimePlugin(session: Session): UnpluginOptions {
    return {
        name: "rastro",
        // Antes do resolvedor do bundler, que mandaria o import do JSX direto para o React.
        enforce: "pre",
        resolveId: (id, importer) => resolveJsxRuntime(id, importer),
        load: (id) => loadJsxSource(id),
        watchChange: (id) => session.invalidate(id),
        vite: {
            ...DEV_SERVER_ONLY,
            configResolved: (config) => session.useRoot(config.root),
            configureServer: (server) => {
                server.middlewares.use(createTraceMiddleware(session));
            },
        },
    };
}

function markPlugin(session: Session): UnpluginOptions {
    return {
        name: "rastro:mark",
        // Depois do compilador do JSX, que lê o código do dev sem nada acrescentado: a posição do atributo e a que
        // ele passa ao `jsxDEV` saem da mesma contagem.
        enforce: "post",
        transform: {
            filter: { id: { include: JSX_FILE, exclude: DEPENDENCY } },
            handler: (code, id) => mark(session, code, id),
        },
        vite: DEV_SERVER_ONLY,
    };
}

function mark(session: Session, code: string, id: string): Marked | undefined {
    const relativePath = relativeToRoot(session.root(), id);
    // Fora da raiz não haveria rastro: o endpoint recusa esses caminhos.
    if (relativePath === undefined) return undefined;
    return markJsx({ code, fileName: id, relativePath });
}

export const rastro = createUnplugin(unpluginFactory);
