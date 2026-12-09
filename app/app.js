import { parseRoute } from './lib/router.js';
import { h, emptyNote } from './views/dom.js';
import * as matches from './views/matches.js';
import * as match from './views/match.js';
import * as competitions from './views/competitions.js';

const view = document.getElementById('view');
const title = document.getElementById('title');
const back = document.getElementById('back');
let cleanup = () => {};
let parent = '#/';
let inAppNav = false; // true once the user has moved inside the app, so Back can use history

const notFound = el => {
  shell.header({ title: 'Not found', back: '#/' });
  el.append(emptyNote('This page does not exist.'), h('p', { className: 'empty' }, h('a', { href: '#/' }, 'Go to matches')));
};

const VIEWS = {
  matches: matches.render, match: match.render,
  competitions: competitions.renderList, competition: competitions.renderCompetition,
  notfound: notFound,
};

const shell = {
  // back: the parent route used when there is no in-app history (e.g. a shared link).
  header({ title: text, back: parentHref = null }) {
    title.textContent = text;
    document.title = text === 'CompactSports' ? text : `${text} · CompactSports`;
    parent = parentHref;
    back.hidden = !parentHref;
  },
  rerender: () => render(),
};

function render() {
  cleanup();
  view.replaceChildren();
  const route = parseRoute(location.hash);
  const section = route.name.startsWith('competition') ? 'competitions' : 'matches';
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  cleanup = (VIEWS[route.name] ?? notFound)(view, route, shell) ?? (() => {});
}

back.addEventListener('click', () => {
  if (inAppNav && history.length > 1) history.back();
  else location.hash = parent;
});
document.getElementById('refresh').addEventListener('click', render);
addEventListener('hashchange', () => { inAppNav = true; render(); });
render();

// Service workers need https or localhost; on other origins the app simply runs uncached.
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
