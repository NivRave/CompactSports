// Interface text in English (the keys) and Hebrew. Data from ESPN (team names, commentary) stays as sent.
import he from '../i18n/he.js';

const DICTS = { he };
let lang = 'en';

export const setLang = l => { lang = DICTS[l] ? l : 'en'; };
export const getLang = () => lang;
export const dir = () => (lang === 'he' ? 'rtl' : 'ltr');
export const locale = () => (lang === 'he' ? 'he-IL' : 'en-GB');

// t('Updated {n} min ago', { n: 5 }); untranslated text falls back to English.
export function t(text, vars = {}) {
  if (text == null) return '';
  const s = DICTS[lang]?.[text] ?? text;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
