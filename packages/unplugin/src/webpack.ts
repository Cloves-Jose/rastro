import { rastro } from "./plugin.js";

/** O plugin do Rastro para o webpack: `plugins: [rastro()]`. */
export default rastro.webpack;
export { SOURCE_ATTRIBUTE, TRACE_PATH } from "./protocol.js";
export type { RastroOptions } from "./session.js";
