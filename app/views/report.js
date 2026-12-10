// B2: report a problem. Everything is prepared here and shown in full; the reporter sends it themselves.
import { h, put } from './dom.js';
import { t } from '../lib/i18n.js';
import { CONTACT } from '../config.js';
import { contactEmail, reportDetails } from '../lib/report.js';

export function render(el, route, shell) {
  const page = shell.from?.() ?? null;
  shell.header({ title: t('Report a problem'), back: page ?? '#/settings' });
  const email = contactEmail(CONTACT);
  const status = h('p', { className: 'empty', role: 'status' });
  const copy = (text, done) => {
    const fail = () => { status.textContent = t("Can't copy here. Select the text and copy it."); };
    try { navigator.clipboard.writeText(text).then(() => { status.textContent = done; }, fail); } catch { fail(); }
  };
  const box = h('pre', { className: 'report-details', dir: 'ltr', tabindex: '0', 'aria-label': t('Details') });
  const include = h('input', { type: 'checkbox', checked: true, onchange: () => draw() });
  const mail = h('a', { className: 'btn report-btn' }, t('Send an email'));
  let env = { app: null, page: page ?? (location.hash || '#/') };
  const draw = () => {
    const lines = reportDetails(env);
    box.textContent = lines.join('\n');
    box.classList.toggle('is-off', !include.checked);
    if (email) mail.href = 'mailto:' + email;
  };
  put(el,
    h('div', { className: 'prose' }, h('p', {}, t('Something broken, wrong data, or an idea? It goes straight to the person who builds CompactSports.'))),
    h('div', { className: 'report-actions' },
      email && mail,
      email && h('p', { className: 'report-address' }, h('span', { dir: 'ltr' }, email),
        h('button', { type: 'button', className: 'btn', onclick: () => copy(email, t('Address copied.')) }, t('Copy address'))),
      h('label', { className: 'report-include' }, include, h('span', {}, t('Include these details'))),
      box,
      h('button', { type: 'button', className: 'btn', onclick: () => copy(box.textContent, t('Details copied.')) }, t('Copy details'))),
    status,
    h('p', { className: 'empty' }, t('The app sends nothing itself. You see the whole message before you send it.')));
  draw();
  // The shell version actually serving this page; none without a service worker.
  globalThis.caches?.keys().then(keys => { env = { ...env, app: keys.find(k => k.startsWith('cs-shell-')) }; draw(); }, () => {});
}
