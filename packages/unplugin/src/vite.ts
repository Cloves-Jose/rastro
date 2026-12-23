import { rastro } from "./plugin.js";

/** O plugin do Rastro para o Vite: `plugins: [rastro()]`. */
export default rastro.vite;
export { SOURCE_ATTRIBUTE, TRACE_PATH } from "./protocol.js";
export type { RastroOptions } from "./session.js";
