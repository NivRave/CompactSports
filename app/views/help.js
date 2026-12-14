// V30: short answers to the questions people ask, in every language. Linked from Settings and from failed screens.
import { t } from '../lib/i18n.js';
import { href } from '../lib/router.js';
import { h, put } from './dom.js';

// Each text is written out in its own t() call, so the language test finds it.
const QA = () => [
  [t('Installing the app'), t("Open the site in your phone's browser and choose Add to Home screen (Install app on some phones) in its menu. On an iPhone, tap Share, then Add to Home Screen. It then opens from its own icon.")],
  [t('Alerts'), t('Alerts for goals, red cards, kick-off and full time work while the app is open, and for a short while in the background. With the app closed they need a push relay that you run yourself; none is provided.')],
  [t('Why a score can be late'), t('Scores come from ESPN (and from FIFA for the Israeli Premier League) and refresh every 30 seconds while a match is on. Their data can be a minute or two behind the television.')],
  [t('Why a league or a stat is missing'), t('The app shows what ESPN or FIFA publish. Some competitions have no table, line-ups or stats there, and some have less detail. You can add competitions in Settings.')],
  [t('Moving to another device'), t('In Settings, Move to another device saves your settings and favourites as a file. Open that file in the app on the other device. Nothing is stored online.')],
  [t('Spoiler-free mode'), t('In Settings, Spoiler-free mode hides scores until you tap to see them, for every match or only for your teams. Useful when you watch a recording.')],
  [t('Something stuck?'), t('In Settings, Something stuck? clears the scores and files the app has saved and reloads it. Your settings and favourites stay.')],
];

export function render(el, route, shell) {
  shell.header({ title: t('Help'), back: shell.from?.() || href.settings() });
  put(el, QA().map(([q, a]) => [h('h2', { className: 'group-title' }, q), h('div', { className: 'prose' }, h('p', {}, a))]),
    h('p', { className: 'empty' }, h('a', { href: href.report() }, t('Report a problem'))));
}
