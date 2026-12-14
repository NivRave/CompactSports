// B2: report a problem. Everything is prepared here and shown in full; the reporter sends it themselves.
import { h, put } from './dom.js';
import { t, getLang } from '../lib/i18n.js';
import { getPrefs } from '../lib/prefs.js';
import { standalone } from './alerts.js';
import { CONTACT } from '../config.js';
import { failedRequests } from '../providers/index.js';
import { contactEmail, reportDetails, mailtoLink, issueLink, crashFor } from '../lib/report.js';

export function render(el, route, shell) {
  const page = shell.from?.() ?? null, idea = !!route.idea;
  shell.header({ title: idea ? t('Suggest a feature') : route.translation ? t('Fix a translation') : t('Report a problem'), back: page ?? '#/settings' });
  const email = contactEmail(CONTACT);
  const status = h('p', { className: 'empty', role: 'status' });
  const copy = (text, done) => {
    const fail = () => { status.textContent = t("Can't copy here. Select the text and copy it."); };
    try { navigator.clipboard.writeText(text).then(() => { status.textContent = done; }, fail); } catch { fail(); }
  };
  const box = h('pre', { className: 'report-details', dir: 'ltr', tabindex: '0', 'aria-label': t('Details') });
  // An idea rarely needs the device details, so they start switched off there.
  const include = h('input', { type: 'checkbox', checked: !idea, onchange: () => draw() });
  const mail = h('a', { className: 'btn report-btn' }, t('Send an email'));
  const issue = CONTACT.issues && h('a', { className: 'btn report-btn', rel: 'noopener', target: '_blank' }, t('Open a GitHub issue'));
  const root = document.documentElement, now = new Date();
  let env = {
    app: null, page: page ?? (location.hash || '#/'),
    now, offset: -now.getTimezoneOffset(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    lang: getLang(), dark: root.dataset.theme === 'dark' || (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches),
    standalone: standalone(), width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
    ua: navigator.userAgent, online: navigator.onLine, prefs: getPrefs(), failed: failedRequests(), error: page && crashFor(page),
  };
  const draw = () => {
    const lines = reportDetails(env);
    box.textContent = lines.join('\n');
    box.classList.toggle('is-off', !include.checked);
    const details = include.checked ? lines : null;
    // G9: a translation fix is a problem report; the details below carry the language and the page it came from.
    const prompts = idea ? [t('Your idea:'), t('Why it would help:')] : route.translation ? [t('The text that is wrong:'), t('What it should say:')] : [t('What happened:'), t('What did you expect:')];
    if (email) mail.href = mailtoLink(CONTACT, details, prompts, env.page, idea);
    if (issue) issue.href = issueLink(CONTACT, details, env.page, idea);
  };
  put(el,
    h('div', { className: 'prose' }, h('p', {}, idea
      ? t('An idea for CompactSports? It goes straight to the person who builds it.')
      : t('Something broken, wrong data, or an idea? It goes straight to the person who builds CompactSports.'))),
    h('div', { className: 'report-actions' },
      email && mail,
      issue,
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
