import { readFileSync } from "node:fs";
import ReactRefreshPlugin from "@pmmmwh/react-refresh-webpack-plugin";
import rastro from "@rastro/unplugin/webpack";
import HtmlWebpackPlugin from "html-webpack-plugin";
import type { Configuration } from "webpack";
import "webpack-dev-server";

const ROOT = import.meta.dirname;

// A mesma página do Vite, sem o script que ele serve: o webpack põe o bundle no lugar.
const page = readFileSync(`${ROOT}/index.html`, "utf8").replace(/\s*<script type="module"[^>]*><\/script>/, "");

// A mesma loja do vite.config.ts, servida pelo webpack: `npm run dev:webpack`.
const config: Configuration = {
    mode: "development",
    context: ROOT,
    entry: "./src/main.tsx",
    devtool: "eval-source-map",
    // `.ts` antes de `.tsx`, como no Vite.
    resolve: { extensions: [".ts", ".tsx", ".js"] },
    experiments: { css: true },
    module: {
        rules: [{
            test: /\.tsx?$/,
            exclude: /node_modules/,
            loader: "swc-loader",
            options: {
                jsc: {
                    parser: { syntax: "typescript", tsx: true },
                    target: "es2022",
                    // O runtime automático de desenvolvimento passa ao React a posição de cada elemento.
                    transform: { react: { runtime: "automatic", development: true, refresh: true } },
                },
            },
        }],
    },
    plugins: [rastro(), new HtmlWebpackPlugin({ templateContent: page }), new ReactRefreshPlugin()],
    devServer: { port: 5173, hot: true },
};

export default config;
