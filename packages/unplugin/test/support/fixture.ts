import { cpSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FIXTURE = fileURLToPath(new URL("../fixtures/app", import.meta.url));

/** Uma cópia do projeto de exemplo por execução, porque um dos testes edita o projeto. */
export function copyFixture(): string {
    const root = mkdtempSync(path.join(tmpdir(), "rastro-app-"));
    cpSync(FIXTURE, root, { recursive: true });
    return root;
}
