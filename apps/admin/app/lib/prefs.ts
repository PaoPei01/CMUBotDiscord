import { cookies } from "next/headers";

import {
  getDictionary,
  LANG_COOKIE,
  normalizeLang,
  normalizeTheme,
  THEME_COOKIE,
  type AdminDictionary,
  type AdminLang,
  type AdminTheme
} from "./i18n";

export type ServerPrefs = {
  lang: AdminLang;
  t: AdminDictionary;
  theme: AdminTheme;
};

export function getServerPrefs(): ServerPrefs {
  const store = cookies();
  const lang = normalizeLang(store.get(LANG_COOKIE)?.value);
  const theme = normalizeTheme(store.get(THEME_COOKIE)?.value);

  return {
    lang,
    t: getDictionary(lang),
    theme
  };
}
