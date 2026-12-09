import { h, put } from './dom.js';
import { t } from '../lib/i18n.js';

const REPO = 'https://github.com/NivRave/CompactSports';

// Why the app exists, what it does with data, where the data comes from, and the licence.
export function render(el, route, shell) {
  shell.header({ title: t('About'), back: '#/settings' });
  const section = (title, ...body) => [h('h2', { className: 'group-title' }, title), h('div', { className: 'prose' }, ...body)];
  put(el, 
    ...section(t('Why CompactSports'),
      h('p', {}, t('Score apps are free, but full of ads, betting and tracking. CompactSports shows the football and nothing else: no ads, no betting, no tracking and no account. It is free for everyone.'))),
    ...section(t('Privacy'),
      h('p', {}, t('No analytics, no trackers, no cookies. Your settings and favourites stay on this device. The app talks only to ESPN for scores and, if you set one up, to your own push relay.'))),
    ...section(t('Data'),
      h('p', {}, t("Scores and statistics come from ESPN's public website data, which is unofficial and may change. CompactSports is not affiliated with ESPN. Momentum is CompactSports' own estimate."))),
    ...section(t('Open source'),
      h('p', {}, t('MIT licence. Source code, issues and the privacy statement:'), ' ', h('a', { href: REPO, rel: 'noopener', target: '_blank' }, 'github.com/NivRave/CompactSports'))),
  );
}
