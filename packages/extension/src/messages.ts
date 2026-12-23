import type english from "../public/_locales/en/messages.json";

/** As chaves dos textos da barra, tiradas do arquivo em inglês: um texto que falta não compila. */
export type MessageKey = keyof typeof english;

export type Translate = (key: MessageKey) => string;
