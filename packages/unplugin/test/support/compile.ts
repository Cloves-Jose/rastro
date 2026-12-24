import { transformAsync, type PresetItem } from "@babel/core";
import { transform as transformWithSwc } from "@swc/core";
import { transformWithOxc } from "vite";

/** Um compilador do JSX como o bundler o roda em desenvolvimento: o código que a marcação recebe depois dele. */
export interface JsxCompiler {
    readonly name: string;
    readonly compile: (code: string, fileName: string) => Promise<string>;
}

export const OXC: JsxCompiler = {
    name: "oxc",
    compile: async (code, fileName) => (await transformWithOxc(code, fileName, { jsx: { runtime: "automatic", development: true } })).code,
};

// O Babel 8 só passa a posição ao `jsxDEV` com `developmentSourceSelf`.
const BABEL_REACT: PresetItem = ["@babel/preset-react", { runtime: "automatic", development: true, developmentSourceSelf: true }];

export const BABEL: JsxCompiler = {
    name: "Babel",
    compile: (code, fileName) => babel(code, fileName, [BABEL_REACT]),
};

// Para navegadores antigos, o spread nas props vira uma chamada (`_objectSpread`), e não um objeto.
export const BABEL_FOR_OLD_BROWSERS: JsxCompiler = {
    name: "Babel para navegadores antigos",
    compile: (code, fileName) => babel(code, fileName, [["@babel/preset-env", { targets: "ie 11" }], BABEL_REACT]),
};

export const SWC: JsxCompiler = {
    name: "SWC",
    compile: async (code, fileName) => (await transformWithSwc(code, {
        filename: fileName,
        jsc: { parser: { syntax: "typescript", tsx: true }, target: "es2022", transform: { react: { runtime: "automatic", development: true } } },
    })).code,
};

async function babel(code: string, fileName: string, presets: PresetItem[]): Promise<string> {
    const result = await transformAsync(code, { filename: fileName, presets, babelrc: false, configFile: false });
    return result?.code ?? "";
}
