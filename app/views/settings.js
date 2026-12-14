import { t, LANGS, getLang } from '../lib/i18n.js';
import { getPrefs, updatePrefs, toggleTeam, setPrimary, toggleComp, toggleHidden, moveComp, orderedCompetitions, allCompetitions, exportPrefs, importPrefs } from '../lib/prefs.js';
import { download } from './extras.js';
import { pushSupported, currentSubscription, enablePush, disablePush } from './push.js';
import { PUSH_EVENTS } from '../lib/push.js';
import { fetchLeagues } from '../providers/index.js';
import { FIFA_COMPETITIONS, isInternational } from '../config.js';
import { CONTACT } from '../config.js';
import { href } from '../lib/router.js';
import { cached, TTL } from '../lib/cache.js';
import { savedDataKeys } from '../lib/update.js';
import { h, emptyNote, svg, starButton, put, fill } from './dom.js';
import { canPrompt, promptInstall, standalone, iosHint } from './alerts.js';

// S1: a setting row is a labelled group in normal flow: its label on top, its control below. No floats, so a
// control can never be pushed beside the label and off the screen.
const group = (id, label, ...controls) => h('div', { className: 'setting', role: 'group', 'aria-labelledby': 'set-' + id },
  h('span', { className: 'setting-label', id: 'set-' + id }, label), ...controls);

// A row of radio buttons styled as a segmented control.
function choice(legend, name, options, value, onPick) {
  return group(name, legend,
    h('div', { className: 'segmented' }, options.map(([v, label]) => h('label', {},
      h('input', { type: 'radio', name, value: String(v), checked: v === value, onchange: () => onPick(v) }),
      h('span', {}, label)))));
}

// S2: a language change redraws the page and flips its direction. Keep the Language row where it was on screen,
// and the page against both edges.
function keepInView(id, change) {
  const before = document.getElementById(id)?.getBoundingClientRect().top;
  // The page is redrawn once the new language's file has arrived, so measure after that.
  addEventListener('applied', () => {
    const after = document.getElementById(id)?.getBoundingClientRect().top;
    scrollTo({ left: 0, top: before == null || after == null ? scrollY : scrollY + after - before });
  }, { once: true });
  change();
}

const iconBtn = (label, text, onclick, extra = {}) => h('button', { type: 'button', className: 'mini-btn', 'aria-label': label, onclick, ...extra }, text);
const chevron = d => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
const UP = 'M6 15l6-6 6 6', DOWN = 'M6 9l6 6 6-6';

async function unstick() {
  try { for (const k of savedDataKeys(Object.keys(localStorage))) localStorage.removeItem(k); } catch { /* storage off */ }
  try { for (const k of await caches.keys()) if (k.startsWith('cs-shell-')) await caches.delete(k); } catch { /* no caches */ }
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* no worker */ }
  location.reload();
}

export function render(el, route, shell) {
  shell.header({ title: t('Settings') });
  const status = h('p', { className: 'empty', role: 'status' });
  const draw = () => {
    const p = getPrefs();
    const set = fn => { updatePrefs(fn); draw(); };
    const all = allCompetitions(p);
    const slugs = all.map(c => c.slug);
    const ordered = [...orderedCompetitions(all, { ...p, hidden: [] })];

    fill(el,
      h('h2', { className: 'group-title' }, t('Help and feedback')),
      h('p', { className: 'empty button-row' },
        h('a', { className: 'btn', href: href.help() }, t('Help')),
        h('a', { className: 'btn', href: href.report() }, t('Report a problem')),
        h('a', { className: 'btn', href: href.report(true) }, t('Suggest a feature')),
        h('a', { className: 'btn', href: href.about() }, t('About'))),

      h('h2', { className: 'group-title' }, t('Display')),
      h('div', { className: 'settings' },
        choice(t('Time format'), 'time', [['24', t('24-hour')], ['12', t('12-hour')]], p.time, v => set(q => ({ ...q, time: v }))),
        choice(t('Theme'), 'theme', [['auto', t('Auto')], ['light', t('Light')], ['dark', t('Dark')]], p.theme, v => set(q => ({ ...q, theme: v }))),
        // G8: each language in its own name; five don't fit a segmented row at 360 px, so a list.
        group('lang', t('Language'),
          h('select', { id: 'lang-pick', className: 'lang-pick', 'aria-labelledby': 'set-lang', onchange: e => keepInView('set-lang', () => set(q => ({ ...q, lang: e.target.value }))) },
            [['auto', t('Auto')], ...Object.entries(LANGS).map(([k, l]) => [k, l.name])].map(([v, label]) => h('option', { value: v, selected: v === p.lang, lang: v === 'auto' ? null : v }, label))),
          // G9: say which languages a machine wrote, and how to fix them.
          LANGS[getLang()].machine && h('small', { className: 'block muted' }, t('This language was translated by Claude Code, an AI, and has not been checked by a native speaker.'), ' ',
            h('a', { href: href.report('translation') }, t('Fix a translation')))),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, t('Team colours')), h('small', {}, t('Use my team\'s colour for links and buttons where it is easy to read'))),
          h('input', { type: 'checkbox', checked: p.teamColours, onchange: e => set(q => ({ ...q, teamColours: e.target.checked })) })),
        choice(t('Spoiler-free'), 'spoilers', [['off', t('Off')], ['followed', t('My teams')], ['all', t('All matches')]], p.spoilers, v => set(q => ({ ...q, spoilers: v }))),
        choice(t('Start screen'), 'start', [['matches', t('Matches')], ['competitions', t('Competitions')]], p.start, v => set(q => ({ ...q, start: v })))),

      h('h2', { className: 'group-title' }, t('Data')),
      h('div', { className: 'settings' },
        choice(t('Live refresh'), 'refresh', [[15, '15 s'], [30, '30 s'], [60, '60 s'], [0, t('Manual')]], p.refresh, v => set(q => ({ ...q, refresh: v }))),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, t('Data saver')), h('small', {}, t('Refresh every 60 s and skip team crests'))),
          h('input', { type: 'checkbox', checked: p.dataSaver, onchange: e => set(q => ({ ...q, dataSaver: e.target.checked })) }))),

      h('h2', { className: 'group-title' }, t('Other sports')),
      h('div', { className: 'settings' },
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, t('Basketball (NBA)')), h('small', {}, t('Scores, points by quarter, team stats and conference tables'))),
          h('input', { type: 'checkbox', checked: p.sports.nba, onchange: e => set(q => ({ ...q, sports: { ...q.sports, nba: e.target.checked } })) }))),

      h('h2', { className: 'group-title' }, t('Alerts while open')),
      h('div', { className: 'settings' },
        choice(t('Alert me about'), 'alerts', [['followed', t('Followed teams')], ['all', t('All on screen')], ['off', t('Off')]], p.alerts, v => set(q => ({ ...q, alerts: v }))),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, t('Sound')), h('small', {}, t('A short tone with each alert'))),
          h('input', { type: 'checkbox', checked: p.sound, onchange: e => set(q => ({ ...q, sound: e.target.checked })) })),
        h('label', { className: 'setting toggle' },
          h('span', {}, h('strong', {}, t('Vibrate')), h('small', {}, t('Where the device supports it'))),
          h('input', { type: 'checkbox', checked: p.vibrate, onchange: e => set(q => ({ ...q, vibrate: e.target.checked })) }))),
      h('p', { className: 'empty' }, t('Alerts appear while CompactSports is open: goals and red cards, plus kick-off and full time for followed teams. The match you are viewing always alerts.')),

      h('h2', { className: 'group-title' }, t('Push alerts')),
      pushSection(p, set, draw),

      h('h2', { className: 'group-title' }, t('Install')),
      standalone() ? h('p', { className: 'empty' }, t('CompactSports is installed on this device.'))
        : canPrompt() ? h('p', { className: 'empty' }, h('button', { type: 'button', className: 'btn', onclick: () => promptInstall().then(draw) }, t('Install CompactSports')))
          : h('p', { className: 'empty' }, iosHint()
            ? t('On iPhone and iPad: tap Share, then "Add to Home Screen".')
            : t('Use your browser menu to install, for example "Install app" or "Add to Home screen".')),

      h('h2', { className: 'group-title' }, t('Followed teams')),
      p.teams.length
        ? h('ul', { className: 'plain-list' }, p.teams.map(team => h('li', { className: 'list-row' },
          h('span', { className: 'grow' }, team.name),
          team.id === p.primary ? h('span', { className: 'tag' }, t('My team'))
            : iconBtn(t('Make {name} my team', { name: team.name }), t('Make my team'), () => set(q => setPrimary(q, team))),
          iconBtn(t('Unfollow {name}', { name: team.name }), t('Unfollow'), () => set(q => toggleTeam(q, team))))))
        : emptyNote(t('Follow a team with the star on a match page. Its matches then appear first, under "My matches".')),

      h('h2', { className: 'group-title' }, t('Competitions')),
      h('ul', { className: 'plain-list' }, ordered.map((c, i) => {
        const shown = !p.hidden.includes(c.slug), followed = p.comps.includes(c.slug);
        return h('li', { className: 'list-row' + (shown ? '' : ' is-off') },
          h('span', { className: 'grow' }, c.name),
          starButton(c.name, () => followed, () => set(q => toggleComp(q, c.slug))),
          h('label', { className: 'show-toggle' },
            h('input', { type: 'checkbox', checked: shown, onchange: () => set(q => toggleHidden(q, c.slug)) }),
            h('span', {}, t('Show'))),
          iconBtn(t('Move {name} up', { name: c.name }), chevron(UP), () => set(q => moveComp(q, c.slug, -1, slugs)), { disabled: i === 0 }),
          iconBtn(t('Move {name} down', { name: c.name }), chevron(DOWN), () => set(q => moveComp(q, c.slug, 1, slugs)), { disabled: i === ordered.length - 1 }),
          c.added && iconBtn(t('Remove {name}', { name: c.name }), t('Remove'), () => set(q => ({ ...q, extra: q.extra.filter(e => e.slug !== c.slug), comps: q.comps.filter(s => s !== c.slug) }))));
      })),
      h('p', { className: 'empty' }, h('button', { type: 'button', className: 'btn', onclick: () => addCompetitions(draw) }, t('Add competitions'))),

      // V33: one button for a stuck app: drop saved scores, the offline copy of the app and its worker, then reload.
      h('h2', { className: 'group-title' }, t('Something stuck?')),
      h('div', { className: 'settings' }, h('div', { className: 'setting' },
        h('small', { className: 'block muted' }, t('Clears the scores and files the app has saved, and reloads it. Your settings and favourites stay.')),
        h('button', { type: 'button', className: 'btn', onclick: unstick }, t('Clear saved data and reload')))),
      h('h2', { className: 'group-title' }, t('Move to another device')),
      h('p', { className: 'empty button-row' },
        h('button', { type: 'button', className: 'btn', onclick: () => download('compactsports-settings.json', exportPrefs(getPrefs()), 'application/json') }, t('Export settings')),
        h('label', { className: 'btn file-btn' }, t('Import settings'),
          h('input', { type: 'file', accept: 'application/json,.json', className: 'sr-only', onchange: async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const imported = importPrefs(await file.text());
              updatePrefs(() => imported);
              draw();
              status.textContent = t('Imported: {teams} followed teams, {comps} followed competitions.', { teams: imported.teams.length, comps: imported.comps.length });
            } catch (err) { status.textContent = err.message; }
          } }))),
      status,
      h('p', { className: 'empty' }, t('Settings, favourites and added competitions are saved as a small file you keep. There is no account and nothing is uploaded.')),
      h('p', { className: 'empty' }, t('Followed competitions are listed first on the Matches screen. Hidden ones are not loaded at all. Each shown competition adds one request per refresh. Everything here is stored on this device only.')),
      h('p', { className: 'empty' }, h('a', { href: href.whatsNew() }, t("What's new"))),
      CONTACT.issues && h('p', { className: 'empty' }, h('a', { href: CONTACT.repo, rel: 'noopener', target: '_blank' }, t('Source code (MIT)'))));
  };
  draw();
}

// Search ESPN's football catalogue (about 220 competitions) and add or remove any of them.
function addCompetitions(onDone) {
  const list = h('ul', { className: 'plain-list catalogue' }, h('li', { className: 'empty' }, t('Loading…')));
  const search = h('input', { type: 'search', className: 'search', placeholder: t('Search competitions'), 'aria-label': t('Search competitions'), autocomplete: 'off' });
  const dialog = h('dialog', { className: 'picker sheet', 'aria-label': t('Add competitions') },
    h('h2', { className: 'cal-month' }, t('Add competitions')), search, list,
    h('div', { className: 'cal-foot' }, h('span'), h('button', { type: 'button', className: 'btn', onclick: () => dialog.close() }, t('Done'))));
  let leagues = [];
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const p = getPrefs(), have = new Set(allCompetitions(p).map(c => c.slug));
    const shown = leagues.filter(l => !q || l.name.toLowerCase().includes(q) || l.slug.includes(q)).slice(0, 60);
    const row = l => {
      const added = have.has(l.slug), isDefault = added && !p.extra.some(e => e.slug === l.slug);
      return h('li', { className: 'list-row' }, h('span', { className: 'grow' }, l.name, !l.standings && h('small', { className: 'muted block' }, t('No table available'))),
        isDefault ? h('span', { className: 'muted' }, t('Default'))
          : h('button', { type: 'button', className: 'mini-btn', 'aria-pressed': String(added), onclick: () => {
            updatePrefs(x => (added ? { ...x, extra: x.extra.filter(e => e.slug !== l.slug) } : { ...x, extra: [...x.extra, { slug: l.slug, name: l.name }] }));
            draw();
          } }, added ? t('Remove') : t('Add')));
    };
    // V5: national-team competitions first, under their own heading.
    const intl = shown.filter(l => isInternational(l.slug)), club = shown.filter(l => !isInternational(l.slug));
    fill(list, ...(shown.length ? [intl.length > 0 && h('li', { className: 'group-title' }, t('International')), intl.map(row),
      intl.length > 0 && club.length > 0 && h('li', { className: 'group-title' }, t('Clubs')), club.map(row)] : [h('li', { className: 'empty' }, t('No competition matches that search.'))]));
  };
  search.addEventListener('input', draw);
  dialog.addEventListener('close', () => { dialog.remove(); onDone(); });
  put(document.body, dialog);
  dialog.showModal();
  // FIFA's competitions lead the list; ESPN's catalogue still names some of them, with no current data.
  const fifa = FIFA_COMPETITIONS.map(c => ({ slug: c.slug, name: t(c.name), standings: true }));
  cached('leagues', TTL.day, fetchLeagues).then(r => { leagues = [...fifa, ...r.data.filter(l => !fifa.some(f => f.slug === l.slug))]; draw(); },
    () => fill(list, h('li', { className: 'empty' }, t("Can't load the catalogue right now."))));
}

const EVENT_LABEL = { kickoff: 'Kick-off', goal: 'Goals', red: 'Red cards', 'half-time': 'Half time', 'full-time': 'Full time',
  lineups: 'Lineups announced', hour: 'One hour to kick-off', moved: 'Kick-off time changed', digest: 'Morning digest (9:00) on matchdays' };

// D1: push alerts through the owner's relay, with per-event, per-competition and quiet-hour controls.
let pushMessage = ''; // survives the section being redrawn after a change
function pushSection(p, set, redraw) {
  const status = h('p', { className: 'empty', role: 'status' }, pushMessage);
  const say = text => { pushMessage = text; status.textContent = text; };
  const toggle = h('button', { type: 'button', className: 'btn' }, t('Checking…'));
  currentSubscription().then(sub => {
    toggle.textContent = sub ? t('Turn off push alerts') : t('Turn on push alerts');
    toggle.onclick = async () => {
      toggle.disabled = true;
      try {
        if (sub) { await disablePush(); say(t('Push alerts are off on this device.')); }
        else { await enablePush(); say(t('Push alerts are on. They arrive even when CompactSports is closed.')); }
        redraw();
      } catch (e) { say(e.message); toggle.disabled = false; }
    };
  }, () => { toggle.textContent = t('Turn on push alerts'); });
  const relay = h('input', { type: 'url', className: 'search', value: p.relay, placeholder: 'https://your-relay.example', autocomplete: 'off',
    onchange: async e => {
      const v = e.target.value.trim();
      const before = getPrefs().relay;
      // Leave the old relay first, so it stops sending to this device.
      if (v !== before && await currentSubscription().catch(() => null)) { await disablePush(); say(t('Push alerts are off on this device.')); }
      set(q => ({ ...q, relay: v }));
      if (v && getPrefs().relay === before && v !== before) say(t('That address is not valid: it must start with https://.'));
    } });
  const time = (label, key) => h('label', { className: 'time-field' }, h('span', {}, label),
    h('input', { type: 'time', value: p[key], onchange: e => set(q => ({ ...q, [key]: e.target.value })) }));
  const shown = allCompetitions(p).filter(c => !p.hidden.includes(c.slug));
  return h('div', {},
    !pushSupported() && h('p', { className: 'empty' }, t('This browser does not support push. On iPhone and iPad, install CompactSports to the Home Screen, then open it from there.')),
    h('div', { className: 'settings' },
      h('label', { className: 'setting' }, h('span', { className: 'setting-label' }, t('Relay address')), relay),
      group('push-events', t('Alert me about'),
        h('div', { className: 'checks' }, PUSH_EVENTS.map(k => h('label', {},
          h('input', { type: 'checkbox', checked: !!p.pushEvents[k], onchange: e => set(q => ({ ...q, pushEvents: { ...q.pushEvents, [k]: e.target.checked } })) }),
          t(EVENT_LABEL[k]))))),
      group('quiet', t('Quiet hours (no alerts)'),
        h('div', { className: 'checks' }, time(t('From'), 'quietFrom'), time(t('To'), 'quietTo'))),
      group('muted', t('Competitions with alerts'),
        h('div', { className: 'checks' }, shown.map(c => h('label', {},
          h('input', { type: 'checkbox', checked: !p.muted.includes(c.slug), onchange: e => set(q => ({ ...q, muted: e.target.checked ? q.muted.filter(s => s !== c.slug) : [...q.muted, c.slug] })) }),
          c.name))))),
    h('p', { className: 'empty' }, toggle),
    status,
    h('p', { className: 'empty' }, t('Alerts come for followed teams and for matches with the bell on. They need your own relay (see relay/README.md in the repository); only your followed ids and these choices are sent to it.')));
}
