import { COMPETITIONS } from '../config.js';
import { getPrefs, updatePrefs, toggleTeam, toggleComp, toggleHidden, moveComp, orderedCompetitions } from '../lib/prefs.js';
import { h, emptyNote, svg, starButton } from './dom.js';
import { canPrompt, promptInstall, standalone, iosHint } from './alerts.js';

// A row of radio buttons styled as a segmented control.
function choice(legend, name, options, value, onPick) {
  return h('fieldset', { className: 'setting' },
    h('legend', {}, legend),
    h('div', { className: 'segmented' }, options.map(([v, label]) => h('label', {},
      h('input', { type: 'radio', name, value: String(v), checked: v === value, onchange: () => onPick(v) }),
      h('span', {}, label)))));
}

const iconBtn = (label, text, onclick, extra = {}) => h('button', { type: 'button', className: 'mini-btn', 'aria-label': label, onclick, ...extra }, text);
const chevron = d => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
const UP = 'M6 15l6-6 6 6', DOWN = 'M6 9l6 6 6-6';

export function render(el, route, shell) {
  shell.header({ title: 'Settings' });
  const draw = () => {
    const p = getPrefs();
    const set = fn => { updatePrefs(fn); draw(); };
    const slugs = COMPETITIONS.map(c => c.slug);
    const ordered = [...orderedCompetitions(COMPETITIONS, { ...p, hidden: [] })];

    el.replaceChildren(
      h('h2', { className: 'group-title' }, 'Display'),
      h('div', { className: 'settings' },
        choice('Time format', 'time', [['24', '24-hour'], ['12', '12-hour']], p.time, v => set(q => ({ ...q, time: v }))),
        choice('Theme', 'theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], p.theme, v => set(q => ({ ...q, theme: v }))),
        choice('Start screen', 'start', [['matches', 'Matches'], ['competitions', 'Competitions']], p.start, v => set(q => ({ ...q, start: v })))),

      h('h2', { className: 'group-title' }, 'Data'),
      h('div', { className: 'settings' },
        choice('Live refresh', 'refresh', [[15, '15 s'], [30, '30 s'], [60, '60 s'], [0, 'Manual']], p.refresh, v => set(q => ({ ...q, refresh: v }))),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, 'Data saver'), h('small', {}, 'Refresh every 60 s and skip team crests')),
          h('input', { type: 'checkbox', checked: p.dataSaver, onchange: e => set(q => ({ ...q, dataSaver: e.target.checked })) }))),

      h('h2', { className: 'group-title' }, 'Alerts while open'),
      h('div', { className: 'settings' },
        choice('Alert me about', 'alerts', [['followed', 'Followed teams'], ['all', 'All on screen'], ['off', 'Off']], p.alerts, v => set(q => ({ ...q, alerts: v }))),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, 'Sound'), h('small', {}, 'A short tone with each alert')),
          h('input', { type: 'checkbox', checked: p.sound, onchange: e => set(q => ({ ...q, sound: e.target.checked })) })),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, 'Vibrate'), h('small', {}, 'Where the device supports it')),
          h('input', { type: 'checkbox', checked: p.vibrate, onchange: e => set(q => ({ ...q, vibrate: e.target.checked })) }))),
      h('p', { className: 'empty' }, 'Alerts appear while CompactSports is open: goals and red cards, plus kick-off and full time for followed teams. The match you are viewing always alerts.'),

      h('h2', { className: 'group-title' }, 'Install'),
      standalone() ? h('p', { className: 'empty' }, 'CompactSports is installed on this device.')
        : canPrompt() ? h('p', { className: 'empty' }, h('button', { type: 'button', className: 'btn', onclick: () => promptInstall().then(draw) }, 'Install CompactSports'))
          : h('p', { className: 'empty' }, iosHint()
            ? 'On iPhone and iPad: tap Share, then "Add to Home Screen".'
            : 'Use your browser menu to install, for example "Install app" or "Add to Home screen".'),

      h('h2', { className: 'group-title' }, 'Followed teams'),
      p.teams.length
        ? h('ul', { className: 'plain-list' }, p.teams.map(t => h('li', { className: 'list-row' },
          h('span', { className: 'grow' }, t.name),
          iconBtn(`Unfollow ${t.name}`, 'Unfollow', () => set(q => toggleTeam(q, t))))))
        : emptyNote('Follow a team with the star on a match page. Its matches then appear first, under "My matches".'),

      h('h2', { className: 'group-title' }, 'Competitions'),
      h('ul', { className: 'plain-list' }, ordered.map((c, i) => {
        const shown = !p.hidden.includes(c.slug), followed = p.comps.includes(c.slug);
        return h('li', { className: 'list-row' + (shown ? '' : ' is-off') },
          h('span', { className: 'grow' }, c.name),
          starButton(c.name, () => followed, () => set(q => toggleComp(q, c.slug))),
          h('label', { className: 'show-toggle' },
            h('input', { type: 'checkbox', checked: shown, onchange: () => set(q => toggleHidden(q, c.slug)) }),
            h('span', {}, 'Show')),
          iconBtn(`Move ${c.name} up`, chevron(UP), () => set(q => moveComp(q, c.slug, -1, slugs)), { disabled: i === 0 }),
          iconBtn(`Move ${c.name} down`, chevron(DOWN), () => set(q => moveComp(q, c.slug, 1, slugs)), { disabled: i === ordered.length - 1 }));
      })),
      h('p', { className: 'empty' }, 'Followed competitions are listed first on the Matches screen. Hidden ones are not loaded at all. Everything here is stored on this device only.'));
  };
  draw();
}
