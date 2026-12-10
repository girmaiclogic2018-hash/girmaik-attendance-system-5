import type { Lang } from "./types";
import { en, am } from "./i18n/en-am";
import { om, so } from "./i18n/om-so";
import { wal } from "./i18n/wal";

type Dict = Record<string, string>;

export interface LangMeta {
  id: Lang;
  native: string;
  short: string;
}

export const LANGS: LangMeta[] = [
  { id: "am", native: "አማርኛ", short: "AM" },
  { id: "en", native: "English", short: "EN" },
  { id: "om", native: "Afaan Oromoo", short: "OM" },
  { id: "so", native: "Soomaali", short: "SO" },
  { id: "wal", native: "Wolaytta", short: "WL" },
];

const dicts: Record<Lang, Dict> = { am, en, om, so, wal };

/** Translate a key, falling back to English, then to the raw key. */
export function tr(lang: Lang, key: string): string {
  const table = dicts[lang] ?? en;
  return table[key] ?? en[key] ?? key;
}

export function nativeName(lang: Lang): string {
  return LANGS.find((l) => l.id === lang)?.native ?? "English";
}