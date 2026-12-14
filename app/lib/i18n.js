// Interface text. English is the keys and needs no file; every other language is its own file in app/i18n/,
// fetched only when chosen (V2). Data from the providers (team names, commentary) stays as sent.
// machine: written by Claude Code, not yet checked by a native speaker (G9). espn: what ESPN is asked for, where ESPN
// translates its data (Spanish and Portuguese only; for other languages its data stays English, G4 to G6).
// Arabic uses Western digits, so scores and minutes look the same in every language (G2).
export const LANGS = {
  en: { name: 'English', dir: 'ltr', locale: 'en-GB' },
  he: { name: 'עברית', dir: 'rtl', locale: 'he-IL' },
  es: { name: 'Español', dir: 'ltr', locale: 'es-419', espn: 'lang=es&region=es', machine: true },
  pt: { name: 'Português', dir: 'ltr', locale: 'pt-BR', espn: 'lang=pt&region=br', machine: true },
  ar: { name: 'العربية', dir: 'rtl', locale: 'ar-u-nu-latn', machine: true },
};

let lang = 'en', dict = {}, asked = 0, plural = new Intl.PluralRules('en-GB');

// G8: "Auto" takes the first language in the browser's list that the app has.
export const autoLang = (list = globalThis.navigator?.languages ?? [globalThis.navigator?.language ?? 'en']) =>
  list.map(l => String(l).slice(0, 2).toLowerCase()).find(l => LANGS[l]) ?? 'en';

// Resolves once the language's file is loaded; until then the previous language stays. A file that can't be
// fetched (offline and never cached) leaves the app in English.
export async function setLang(l) {
  const mine = ++asked, next = LANGS[l] ? l : 'en';
  let words = {};
  if (next !== 'en') words = await import(`../i18n/${next}.js`).then(m => m.default, () => null);
  if (mine !== asked) return; // a later choice won
  [lang, dict] = words ? [next, words] : ['en', {}];
  plural = new Intl.PluralRules(LANGS[lang].locale);
}
export const getLang = () => lang;
export const espnLang = () => LANGS[lang].espn ?? '';
// The files a language needs offline besides the app's own: its text and, for Hebrew and Arabic, its font.
export const langFiles = (l = lang) => (l === 'en' ? [] : [`./i18n/${l}.js`, ...(l === 'he' || l === 'ar' ? [`./fonts/rubik-${l === 'he' ? 'hebrew' : 'arabic'}.woff2`] : [])]);
export const dir = () => LANGS[lang].dir;
export const locale = () => LANGS[lang].locale;

// t('Updated {n} min ago', { n: 5 }); untranslated text falls back to English. G2: a translation can be a set of
// plural forms ({ one, few, many, other, ... }, as Intl.PluralRules names them), chosen by {n}.
export function t(text, vars = {}) {
  if (text == null) return '';
  const v = dict[text] ?? text;
  const s = typeof v === 'object' ? v[plural.select(Number(vars.n))] ?? v.other : v;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
