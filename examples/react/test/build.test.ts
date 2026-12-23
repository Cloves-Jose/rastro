import { SOURCE_ATTRIBUTE, USAGES_GLOBAL } from "@rastro/unplugin/protocol";
import { build, type Rolldown } from "vite";
import { describe, expect, test } from "vitest";
import config from "../vite.config.js";
import { ROOT } from "./support/dev-server.js";

describe("o build de produção da loja", () => {
    test("não leva a posição do código", async () => {
        const output = await build({ ...config, root: ROOT, configFile: false, logLevel: "silent", build: { write: false } });

        const code = chunksOf(output).map((chunk) => chunk.code).join("\n");
        expect(code).toContain("Rastro Store");
        expect(code).not.toContain(SOURCE_ATTRIBUTE);
    });

    test("não leva o runtime do JSX do Rastro", async () => {
        const output = await build({ ...config, root: ROOT, configFile: false, logLevel: "silent", build: { write: false } });

        expect(chunksOf(output).map((chunk) => chunk.code).join("\n")).not.toContain(USAGES_GLOBAL);
    });
});

function chunksOf(output: Awaited<ReturnType<typeof build>>): readonly Rolldown.OutputChunk[] {
    const outputs = Array.isArray(output) ? output : [output];
    return outputs.flatMap((result) => ("output" in result ? result.output : [])).filter((item) => item.type === "chunk");
}
