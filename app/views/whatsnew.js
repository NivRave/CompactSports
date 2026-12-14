// V31: what changed, from CHANGELOG.md (each entry has a line in every language).
import { t, getLang } from '../lib/i18n.js';
import { parseChangelog } from '../lib/update.js';
import { formatDate } from '../lib/day.js';
import { h, put, fill, emptyNote, failNote } from './dom.js';

export function render(el, route, shell) {
  shell.header({ title: t("What's new"), back: shell.from?.() || '#/settings' });
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  put(el, body);
  let live = true;
  fetch('./CHANGELOG.md').then(r => (r.ok ? r.text() : Promise.reject(new Error(r.status)))).then(md => {
    if (!live) return;
    body.removeAttribute('aria-busy');
    fill(body, parseChangelog(md).map(e => [h('h2', { className: 'group-title' }, formatDate(e.date + 'T12:00:00Z', { day: 'numeric', month: 'long', year: 'numeric' })),
      h('div', { className: 'prose' }, h('p', {}, e.lines[getLang()] ?? e.lines.en))]));
  }, () => { if (live) { body.removeAttribute('aria-busy'); fill(body, failNote(t("Can't load this page right now."))); } });
  return () => { live = false; };
}
