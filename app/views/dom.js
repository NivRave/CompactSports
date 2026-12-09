// All rendering goes through h(): strings become text nodes, so ESPN data can never inject markup.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('aria-') || k.startsWith('data-') || k === 'role') el.setAttribute(k, v);
    else el[k] = v;
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Team crest from ESPN's image host, falling back to the abbreviation.
export function crest({ short, logo }) {
  const fallback = () => h('span', { className: 'crest crest-fallback', 'aria-hidden': 'true' }, short.slice(0, 3));
  if (!logo) return fallback();
  const img = h('img', { className: 'crest', src: logo, alt: '', loading: 'lazy', decoding: 'async', width: 20, height: 20 });
  img.addEventListener('error', () => img.replaceWith(fallback()), { once: true });
  return img;
}

export function ago(savedAt, now = Date.now()) {
  const min = Math.floor((now - savedAt) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  return hr < 24 ? `${hr} h ago` : `${Math.floor(hr / 24)} d ago`;
}

export const staleNote = (savedAt, now = Date.now()) =>
  h('p', { className: 'stale', role: 'status' }, `Offline. Updated ${ago(savedAt, now)}`);

export const errorRow = text => h('p', { className: 'error-row' }, text);

export const emptyNote = text => h('p', { className: 'empty' }, text);

// Tabs are plain links; the current one is marked for screen readers.
export const tabs = (items, current) => h('nav', { className: 'tabs', 'aria-label': 'Sections' },
  items.map(([key, label, link]) => h('a', {
    href: link, 'aria-current': key === current ? 'page' : null,
    // Switching tabs replaces the history entry, so Back leaves the page instead of walking its tabs.
    onclick: e => { e.preventDefault(); location.replace(link); },
  }, label)));
