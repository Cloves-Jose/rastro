import type { OriginCut, OriginKind, OriginNode, SourceLocation } from "@rastro/core";
import type { MessageKey, Translate } from "./messages.js";
import type { PaneState, Problem } from "./trace.js";

export interface PaneActions {
    readonly translate: Translate;
    readonly openInSources: (origin: string, location: SourceLocation) => void;
    readonly openInEditor: (origin: string, location: SourceLocation) => void;
}

const PROBLEM_MESSAGES: Record<Problem, MessageKey> = {
    "no-source": "noSource",
    "not-local": "notLocal",
    unreachable: "unreachable",
    forbidden: "forbidden",
    "invalid-request": "invalidRequest",
    "file-not-found": "fileNotFound",
    "position-outside-file": "positionOutsideFile",
    "no-expression": "noExpression",
};

const KIND_MESSAGES: Record<OriginKind, MessageKey> = {
    expression: "kindExpression",
    variable: "kindVariable",
    function: "kindFunction",
    state: "kindState",
    prop: "kindProp",
    external: "kindExternal",
    unresolved: "kindUnresolved",
};

const CUT_MESSAGES: Record<OriginCut, MessageKey> = { cycle: "cutCycle", depth: "cutDepth" };

export function renderPane(state: PaneState, actions: PaneActions): HTMLElement {
    if (state.kind === "loading") return element("p", "status", actions.translate("loading"));
    if (state.kind === "problem") return element("p", "status", actions.translate(PROBLEM_MESSAGES[state.problem]));
    const section = element("section", "trace");
    if (state.ancestor) section.append(element("p", "note", actions.translate("ancestor")));
    const tree = { origin: state.origin, actions };
    section.append(renderList(state.origins, tree));
    return section;
}

interface Tree {
    readonly origin: string;
    readonly actions: PaneActions;
}

function renderList(origins: readonly OriginNode[], tree: Tree): HTMLElement {
    const list = element("ul", "tree");
    list.append(...origins.map((origin) => renderNode(origin, tree)));
    return list;
}

function renderNode(origin: OriginNode, tree: Tree): HTMLElement {
    const item = element("li", `node node-${origin.kind}`);
    item.append(renderRow(origin, tree));
    if (origin.children.length > 0) item.append(renderList(origin.children, tree));
    return item;
}

function renderRow(origin: OriginNode, tree: Tree): HTMLElement {
    const { translate } = tree.actions;
    const row = element("div", "row");
    row.append(element("span", "kind", translate(KIND_MESSAGES[origin.kind])), element("code", "name", origin.name));
    if (origin.module !== undefined) row.append(element("span", "module", origin.module));
    if (origin.kind === "prop") row.append(element("span", "hint", translate("propHint")));
    if (origin.cut !== undefined) row.append(element("span", "cut", translate(CUT_MESSAGES[origin.cut])));
    if (origin.location !== undefined) row.append(...renderLinks(origin.location, tree));
    return row;
}

function renderLinks(location: SourceLocation, tree: Tree): readonly HTMLElement[] {
    const { translate, openInSources, openInEditor } = tree.actions;
    const sources = button("location", `${location.file}:${location.line}`, translate("openInSources"));
    sources.addEventListener("click", () => openInSources(tree.origin, location));
    const editor = button("editor", "↗", translate("openInEditor"));
    editor.addEventListener("click", () => openInEditor(tree.origin, location));
    return [sources, editor];
}

function button(className: string, text: string, label: string): HTMLButtonElement {
    const created = element("button", className, text);
    created.type = "button";
    created.title = label;
    created.setAttribute("aria-label", label);
    return created;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const created = document.createElement(tag);
    created.className = className;
    if (text !== undefined) created.textContent = text;
    return created;
}
