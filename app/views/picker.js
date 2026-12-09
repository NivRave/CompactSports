import { monthGrid, dayKey } from '../lib/day.js';
import { href } from '../lib/router.js';
import { h } from './dom.js';

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const dayName = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const toDate = key => new Date(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8));
const shiftMonth = (yyyymm, n) => dayKey(new Date(+yyyymm.slice(0, 4), +yyyymm.slice(4, 6) - 1 + n, 1)).slice(0, 6);

// Month picker with dots on match days. matchDays(month) resolves to a Set of day keys (loaded per month).
export function openPicker({ day, today, matchDays }) {
  let month = day.slice(0, 6), days = new Set();
  const loaded = new Map();
  const grid = h('div', { className: 'cal-grid', role: 'grid' });
  const label = h('h2', { className: 'cal-month', 'aria-live': 'polite' });
  const close = () => dialog.close();
  const dialog = h('dialog', { className: 'picker', 'aria-label': 'Pick a day' },
    h('div', { className: 'cal-head' },
      h('button', { type: 'button', className: 'icon-btn chev-left', 'aria-label': 'Previous month', onclick: () => { month = shiftMonth(month, -1); draw(); } }),
      label,
      h('button', { type: 'button', className: 'icon-btn chev-right', 'aria-label': 'Next month', onclick: () => { month = shiftMonth(month, 1); draw(); } })),
    h('div', { className: 'cal-dow', 'aria-hidden': 'true' }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => h('span', {}, d))),
    grid,
    h('div', { className: 'cal-foot' },
      h('a', { className: 'btn', href: href.matches(), onclick: close }, 'Today'),
      h('button', { type: 'button', className: 'btn', onclick: close }, 'Close')));

  function draw() {
    label.textContent = monthName.format(toDate(month + '01'));
    if (!loaded.has(month)) {
      const m = month;
      loaded.set(m, matchDays(m).then(set => { set.forEach(d => days.add(d)); if (dialog.open && month === m) draw(); }, () => {}));
    }
    grid.replaceChildren(...monthGrid(month).map(week => h('div', { className: 'cal-week', role: 'row' }, week.map(d => d
      ? h('a', {
        href: href.matches(d === today ? null : d), role: 'gridcell', onclick: close,
        className: 'cal-day' + (d === day ? ' is-selected' : '') + (d === today ? ' is-today' : '') + (days.has(d) ? ' has-matches' : ''),
        'aria-label': dayName.format(toDate(d)) + (days.has(d) ? ', matches' : '') + (d === today ? ', today' : ''),
        'aria-current': d === day ? 'date' : null,
      }, String(+d.slice(6)))
      : h('span', { className: 'cal-day', 'aria-hidden': 'true' })))));
  }

  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); }); // tap outside closes
  document.body.append(dialog);
  draw();
  dialog.showModal();
}
