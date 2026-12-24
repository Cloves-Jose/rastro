import { transformWithOxc } from "vite";

/** O código que a marcação recebe no dev server: o JSX já compilado pelo oxc, como o Vite faz. */
export async function compileJsx(code: string, fileName: string): Promise<string> {
    const compiled = await transformWithOxc(code, fileName, { jsx: { runtime: "automatic", development: true } });
    return compiled.code;
}
