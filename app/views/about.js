import { h, put } from './dom.js';
import { t } from '../lib/i18n.js';
import { CONTACT } from '../config.js';

// Why the app exists, what it does with data, where the data comes from, and the licence.
export function render(el, route, shell) {
  shell.header({ title: t('About'), back: '#/settings' });
  const section = (title, ...body) => [h('h2', { className: 'group-title' }, title), h('div', { className: 'prose' }, ...body)];
  put(el, 
    ...section(t('Why CompactSports'),
      h('p', {}, t('Score apps are free, but full of ads, betting and tracking. CompactSports shows the football and nothing else: no ads, no betting, no tracking and no account. It is free for everyone.'))),
    ...section(t('Privacy'),
      h('p', {}, t('No analytics, no trackers, no cookies. Your settings and favourites stay on this device. The app talks only to ESPN for scores, to FIFA while the Israeli Premier League is shown and, if you set one up, to your own push relay.'))),
    ...section(t('Data'),
      h('p', {}, t("Scores and statistics come from ESPN's public website data, which is unofficial and may change. The Israeli Premier League comes from FIFA's public data. CompactSports is not affiliated with ESPN or FIFA. Momentum is CompactSports' own estimate."))),
    ...section(t('Contact'),
      h('p', {}, t('Found a problem or have an idea? It opens a draft in your own mail app that you can read and change before sending; the app sends nothing itself.'), ' ',
        h('a', { href: '#/report' }, t('Report a problem')))),
    ...section(t('Open source'),
      // B5: link the repository only while CONTACT.issues is on (it was private until 13 Dec 2026).
      CONTACT.issues ? h('p', {}, t('MIT licence. Source code, issues and the privacy statement:'), ' ', h('a', { href: CONTACT.repo, rel: 'noopener', target: '_blank' }, CONTACT.repo.replace('https://', '')))
        : h('p', {}, t('Open source under the MIT licence.'))),
  );
}
