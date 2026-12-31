import { LANG_COOKIE, LANG_STORAGE_KEY, type Lang } from "./i18n";

export function applyLang(lang: Lang) {
  document.documentElement.lang = lang === "fr" ? "fr-CA" : "en";
}

export function persistLangLocal(lang: Lang) {
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`;
  applyLang(lang);
}

export function readStoredLang(): Lang | null {
  const stored = localStorage.getItem(LANG_STORAGE_KEY);
  return stored === "en" || stored === "fr" ? stored : null;
}
