import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fx } from './helpers.js';
import { parseStatistics } from '../app/providers/espn.js';

// P2: in the scorers and assists tables the Team cell had no width rule, so the browser gave it the space
// and squeezed player names to "Decl…". Team must be a narrow column; Player takes the rest.
test('P2: the Team column of the leader tables is narrow (width 1%, no wrapping)', () => {
  const view = readFileSync(new URL('../app/views/competitions.js', import.meta.url), 'utf8');
  const leaders = view.slice(view.indexOf('function leadersView'), view.indexOf('}', view.indexOf('h(\'td\', { className: \'num pts\' }, l.value)')));
  assert.match(leaders, /th\(t\('Team'\), 'code-col'\)/);
  assert.match(leaders, /h\('td', \{ className: 'code-col/);
  const css = readFileSync(new URL('../app/styles/app.css', import.meta.url), 'utf8') + readFileSync(new URL('../app/styles/more.css', import.meta.url), 'utf8');
  assert.match(css, /\.standings \.code-col \{[^}]*width: 1%[^}]*white-space: nowrap/);
});

test('P2: leaders carry their team id and crest', () => {
  const l = parseStatistics(fx('statistics-eng.1.json')).scorers[0];
  assert.equal(l.teamId, '382');
  assert.match(l.logo, /500\/382\.png$/);
  assert.match(l.logoDark, /500-dark\/382\.png$/);
});
