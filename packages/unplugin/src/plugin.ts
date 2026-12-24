import { createUnplugin, type UnpluginFactory, type UnpluginOptions, type WebpackCompiler } from "unplugin";
import { exactRegex } from "unplugin/utils/filter";
import type { Plugin as VitePlugin } from "vite";
import { createTraceMiddleware, type Middleware } from "./endpoint.js";
import { JSX_DEV_RUNTIME, JSX_SOURCE_MODULE, loadJsxSource, resolveJsxRuntime } from "./jsx-source.js";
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
        // Só os ids do runtime: no webpack, um `load` sem filtro passaria por todo módulo, inclusive o CSS.
        resolveId: { filter: { id: exactRegex(JSX_DEV_RUNTIME) }, handler: (id, importer) => resolveJsxRuntime(id, importer) },
        load: { filter: { id: exactRegex(JSX_SOURCE_MODULE) }, handler: (id) => loadJsxSource(id) },
        watchChange: (id) => session.invalidate(id),
        vite: viteServer(session),
        webpack: webpackServer(session),
    };
}

// Em cada bundler, a raiz do projeto e o endpoint no dev server.
function viteServer(session: Session): Partial<VitePlugin> {
    return {
        ...DEV_SERVER_ONLY,
        configResolved: (config) => session.useRoot(config.root),
        configureServer: (server) => {
            server.middlewares.use(createTraceMiddleware(session));
        },
    };
}

function webpackServer(session: Session): (compiler: WebpackCompiler) => void {
    return (compiler) => {
        session.useRoot(compiler.context);
        addToDevServer(compiler, createTraceMiddleware(session));
    };
}

type SetupMiddlewares = (middlewares: unknown[], devServer: unknown) => unknown[];

/**
 * O `webpack serve` monta o dev server com as opções da configuração depois de aplicar os plugins, e é por elas que
 * o endpoint entra, sem tirar os middlewares que o app já tinha. Quem cria o dev server pela API do Node, com outras
 * opções, precisa passar as da configuração.
 */
function addToDevServer(compiler: WebpackCompiler, middleware: Middleware): void {
    const devServer = compiler.options.devServer ?? {};
    if (devServer === false) return;
    const previous = devServer["setupMiddlewares"] as SetupMiddlewares | undefined;
    // Na frente dos outros: o fallback de um SPA para o index.html responderia também ao caminho do endpoint.
    const setupMiddlewares: SetupMiddlewares = (middlewares, server) => [middleware, ...(previous?.(middlewares, server) ?? middlewares)];
    // Pelo `Object.assign`, porque o tipo da opção muda quando o app importa os tipos do webpack-dev-server.
    compiler.options.devServer = Object.assign(devServer, { setupMiddlewares });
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
