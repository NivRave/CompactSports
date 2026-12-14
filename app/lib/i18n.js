// Interface text. English is the keys and needs no file; every other language is its own file in app/i18n/,
// fetched only when chosen (V2). Data from the providers (team names, commentary) stays as sent.
export const LANGS = {
  en: { name: 'English', dir: 'ltr', locale: 'en-GB' },
  he: { name: 'עברית', dir: 'rtl', locale: 'he-IL' },
};

let lang = 'en', dict = {}, asked = 0;

// Resolves once the language's file is loaded; until then the previous language stays. A file that can't be
// fetched (offline and never cached) leaves the app in English.
export async function setLang(l) {
  const mine = ++asked, next = LANGS[l] ? l : 'en';
  let words = {};
  if (next !== 'en') words = await import(`../i18n/${next}.js`).then(m => m.default, () => null);
  if (mine !== asked) return; // a later choice won
  [lang, dict] = words ? [next, words] : ['en', {}];
}
export const getLang = () => lang;
export const dir = () => LANGS[lang].dir;
export const locale = () => LANGS[lang].locale;

// t('Updated {n} min ago', { n: 5 }); untranslated text falls back to English.
export function t(text, vars = {}) {
  if (text == null) return '';
  const s = dict[text] ?? text;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
