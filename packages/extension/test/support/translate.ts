import english from "../../public/_locales/en/messages.json";
import portuguese from "../../public/_locales/pt_BR/messages.json";
import type { Translate } from "../../src/messages.js";

export const LOCALES: Readonly<Record<string, Readonly<Record<string, { readonly message: string }>>>> = { en: english, pt_BR: portuguese };

/** Os textos em inglês, como o Chrome mostraria. */
export const translate: Translate = (key) => english[key].message;
