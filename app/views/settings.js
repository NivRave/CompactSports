import { getPrefs, updatePrefs, toggleTeam, toggleComp, toggleHidden, moveComp, orderedCompetitions, allCompetitions, exportPrefs, importPrefs } from '../lib/prefs.js';
import { download } from './extras.js';
import { pushSupported, currentSubscription, enablePush, disablePush } from './push.js';
import { PUSH_EVENTS } from '../lib/push.js';
import { fetchLeagues } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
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
  const status = h('p', { className: 'empty', role: 'status' });
  const draw = () => {
    const p = getPrefs();
    const set = fn => { updatePrefs(fn); draw(); };
    const all = allCompetitions(p);
    const slugs = all.map(c => c.slug);
    const ordered = [...orderedCompetitions(all, { ...p, hidden: [] })];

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

      h('h2', { className: 'group-title' }, 'Push alerts'),
      pushSection(p, set, draw),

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
          iconBtn(`Move ${c.name} down`, chevron(DOWN), () => set(q => moveComp(q, c.slug, 1, slugs)), { disabled: i === ordered.length - 1 }),
          c.added && iconBtn(`Remove ${c.name}`, 'Remove', () => set(q => ({ ...q, extra: q.extra.filter(e => e.slug !== c.slug), comps: q.comps.filter(s => s !== c.slug) }))));
      })),
      h('p', { className: 'empty' }, h('button', { type: 'button', className: 'btn', onclick: () => addCompetitions(draw) }, 'Add competitions')),

      h('h2', { className: 'group-title' }, 'Move to another device'),
      h('p', { className: 'empty button-row' },
        h('button', { type: 'button', className: 'btn', onclick: () => download('compactsports-settings.json', exportPrefs(getPrefs()), 'application/json') }, 'Export settings'),
        h('label', { className: 'btn file-btn' }, 'Import settings',
          h('input', { type: 'file', accept: 'application/json,.json', className: 'sr-only', onchange: async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const imported = importPrefs(await file.text());
              updatePrefs(() => imported);
              draw();
              status.textContent = `Imported: ${imported.teams.length} followed team${imported.teams.length === 1 ? '' : 's'}, ${imported.comps.length} followed competition${imported.comps.length === 1 ? '' : 's'}.`;
            } catch (err) { status.textContent = err.message; }
          } }))),
      status,
      h('p', { className: 'empty' }, 'Settings, favourites and added competitions are saved as a small file you keep. There is no account and nothing is uploaded.'),
      h('p', { className: 'empty' }, 'Followed competitions are listed first on the Matches screen. Hidden ones are not loaded at all. Each shown competition adds one request per refresh. Everything here is stored on this device only.'));
  };
  draw();
}

// Search ESPN's football catalogue (about 220 competitions) and add or remove any of them.
function addCompetitions(onDone) {
  const list = h('ul', { className: 'plain-list catalogue' }, h('li', { className: 'empty' }, 'Loading…'));
  const search = h('input', { type: 'search', className: 'search', placeholder: 'Search competitions', 'aria-label': 'Search competitions', autocomplete: 'off' });
  const dialog = h('dialog', { className: 'picker sheet', 'aria-label': 'Add competitions' },
    h('h2', { className: 'cal-month' }, 'Add competitions'), search, list,
    h('div', { className: 'cal-foot' }, h('span'), h('button', { type: 'button', className: 'btn', onclick: () => dialog.close() }, 'Done')));
  let leagues = [];
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const p = getPrefs(), have = new Set(allCompetitions(p).map(c => c.slug));
    const shown = leagues.filter(l => !q || l.name.toLowerCase().includes(q) || l.slug.includes(q)).slice(0, 60);
    list.replaceChildren(...(shown.length ? shown.map(l => {
      const added = have.has(l.slug), isDefault = added && !p.extra.some(e => e.slug === l.slug);
      return h('li', { className: 'list-row' }, h('span', { className: 'grow' }, l.name, !l.standings && h('small', { className: 'muted block' }, 'No table available')),
        isDefault ? h('span', { className: 'muted' }, 'Default')
          : h('button', { type: 'button', className: 'mini-btn', 'aria-pressed': String(added), onclick: () => {
            updatePrefs(x => (added ? { ...x, extra: x.extra.filter(e => e.slug !== l.slug) } : { ...x, extra: [...x.extra, { slug: l.slug, name: l.name }] }));
            draw();
          } }, added ? 'Remove' : 'Add'));
    }) : [h('li', { className: 'empty' }, 'No competition matches that search.')]));
  };
  search.addEventListener('input', draw);
  dialog.addEventListener('close', () => { dialog.remove(); onDone(); });
  document.body.append(dialog);
  dialog.showModal();
  cached('leagues', TTL.day, fetchLeagues).then(r => { leagues = r.data; draw(); },
    () => list.replaceChildren(h('li', { className: 'empty' }, "Can't load the catalogue right now.")));
}

const EVENT_LABEL = { kickoff: 'Kick-off', goal: 'Goals', red: 'Red cards', 'half-time': 'Half time', 'full-time': 'Full time' };

// D1: push alerts through the owner's relay, with per-event, per-competition and quiet-hour controls.
let pushMessage = ''; // survives the section being redrawn after a change
function pushSection(p, set, redraw) {
  const status = h('p', { className: 'empty', role: 'status' }, pushMessage);
  const say = text => { pushMessage = text; status.textContent = text; };
  const toggle = h('button', { type: 'button', className: 'btn' }, 'Checking…');
  currentSubscription().then(sub => {
    toggle.textContent = sub ? 'Turn off push alerts' : 'Turn on push alerts';
    toggle.onclick = async () => {
      toggle.disabled = true;
      try {
        if (sub) { await disablePush(); say('Push alerts are off on this device.'); }
        else { await enablePush(); say('Push alerts are on. They arrive even when CompactSports is closed.'); }
        redraw();
      } catch (e) { say(e.message); toggle.disabled = false; }
    };
  }, () => { toggle.textContent = 'Turn on push alerts'; });
  const relay = h('input', { type: 'url', className: 'search', value: p.relay, placeholder: 'https://your-relay.example', 'aria-label': 'Relay address', autocomplete: 'off',
    onchange: e => {
      const v = e.target.value.trim();
      const before = getPrefs().relay;
      set(q => ({ ...q, relay: v }));
      if (v && getPrefs().relay === before && v !== before) say('That address is not valid: it must start with https://.');
    } });
  const time = (label, key) => h('label', { className: 'time-field' }, h('span', {}, label),
    h('input', { type: 'time', value: p[key], onchange: e => set(q => ({ ...q, [key]: e.target.value })) }));
  const shown = allCompetitions(p).filter(c => !p.hidden.includes(c.slug));
  return h('div', {},
    !pushSupported() && h('p', { className: 'empty' }, 'This browser does not support push. On iPhone and iPad, install CompactSports to the Home Screen, then open it from there.'),
    h('div', { className: 'settings' },
      h('div', { className: 'setting' }, h('legend', {}, 'Relay address'), relay),
      h('fieldset', { className: 'setting' }, h('legend', {}, 'Alert me about'),
        h('div', { className: 'checks' }, PUSH_EVENTS.map(k => h('label', {},
          h('input', { type: 'checkbox', checked: !!p.pushEvents[k], onchange: e => set(q => ({ ...q, pushEvents: { ...q.pushEvents, [k]: e.target.checked } })) }),
          EVENT_LABEL[k])))),
      h('fieldset', { className: 'setting' }, h('legend', {}, 'Quiet hours (no alerts)'),
        h('div', { className: 'checks' }, time('From', 'quietFrom'), time('To', 'quietTo'))),
      h('fieldset', { className: 'setting' }, h('legend', {}, 'Competitions with alerts'),
        h('div', { className: 'checks' }, shown.map(c => h('label', {},
          h('input', { type: 'checkbox', checked: !p.muted.includes(c.slug), onchange: e => set(q => ({ ...q, muted: e.target.checked ? q.muted.filter(s => s !== c.slug) : [...q.muted, c.slug] })) }),
          c.name))))),
    h('p', { className: 'empty' }, toggle),
    status,
    h('p', { className: 'empty' }, 'Alerts come for followed teams and for matches with the bell on. They need your own relay (see relay/README.md in the repository); only your followed ids and these choices are sent to it.'));
}
