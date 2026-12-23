import path from "node:path";

/** O Vite usa barras normais, e a letra do drive pode chegar minúscula ou maiúscula. */
export function toPosix(file: string): string {
    return file.replaceAll("\\", "/").replace(/^[a-z]:/, (drive) => drive.toUpperCase());
}

/** O caminho relativo à raiz, ou `undefined` quando o arquivo está fora dela. */
export function relativeToRoot(root: string, file: string): string | undefined {
    const base = toPosix(root).replace(/\/?$/, "/");
    const target = path.posix.normalize(absoluteIn(base, toPosix(file)));
    return target.startsWith(base) ? target.slice(base.length) : undefined;
}

function absoluteIn(base: string, file: string): string {
    const absolute = path.posix.isAbsolute(file) || path.win32.isAbsolute(file);
    return absolute ? file : base + file;
}
