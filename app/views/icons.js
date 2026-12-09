// P1: match event icons, drawn as inline SVG (no emoji, nothing from another host). Size: --icon-event.
// The icon is decorative; the row's label (a visually hidden "Goal: ") carries the meaning.
import { svg } from './dom.js';
import { iconName } from '../lib/events.js';

// A football: a circle, a centre pentagon and five seams to the edge.
const ball = (cls = '') => [
  svg('circle', { cx: 12, cy: 12, r: 10.8, class: 'ball-body' + cls }),
  svg('path', { d: 'M12 7.4l4.4 3.2-1.7 5.1H9.3l-1.7-5.1z', class: 'ball-patch' }),
  svg('path', { d: 'M12 7.4V1.4M16.4 10.6l5.7-1.9M14.7 15.7l3.5 4.9M9.3 15.7l-3.5 4.9M7.6 10.6l-5.7-1.9', class: 'ball-seam' }),
];
const badge = text => [svg('rect', { x: 13, y: 13, width: 11, height: 11, rx: 2.5, class: 'ev-badge' }),
  svg('text', { x: 18.5, y: 21.6, 'text-anchor': 'middle', class: 'ev-badge-text' }, text)];
const card = (cls, x = 5, y = 1.5) => svg('rect', { x, y, width: 14, height: 21, rx: 2.5, class: 'ev-card ' + cls });

const DRAW = {
  ball: () => ball(),
  'ball-pen': () => [...ball(), ...badge('P')],
  'ball-og': () => [...ball(' is-og'), ...badge('OG')],
  'ball-miss': () => [...ball(' is-miss'), svg('path', { d: 'M4 20L20 4', class: 'ev-strike' })],
  'card-yellow': () => card('is-yellow'),
  'card-red': () => card('is-red'),
  'card-second': () => [card('is-yellow', 1, 0), card('is-red', 9, 3)],
  // On (green, up) and off (red, down).
  sub: () => [svg('path', { d: 'M7 20V5M3 9l4-4 4 4', class: 'ev-arrow is-on' }), svg('path', { d: 'M17 4v15M13 15l4 4 4-4', class: 'ev-arrow is-off' })],
};

export const eventIcon = e => svg('svg', { viewBox: '0 0 24 24', class: 'ev-icon icon-' + iconName(e), 'aria-hidden': 'true', focusable: 'false' },
  DRAW[iconName(e)]());
