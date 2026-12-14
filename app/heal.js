// A deploy can leave an installed app with app files from two versions for one load; an ES module then
// fails to link and the page stays blank. On that specific error, drop the app's cache and reload once.
addEventListener('error', e => {
  if (globalThis.navigator?.onLine === false) return; // offline: the file is missing because the network is, not a bad deploy
  const msg = String(e.message || e.error?.message || '');
  if (!/(does not|doesn't) provide an export named|import not found|Importing binding name .* is not found|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(msg)) return;
  try {
    if (sessionStorage.getItem('cs-healed')) return; // one try per tab session, never a reload loop
    sessionStorage.setItem('cs-healed', String(Date.now()));
  } catch { return; }
  const clear = 'caches' in self
    ? caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('cs-shell-')).map(k => caches.delete(k))))
    : Promise.resolve();
  clear.finally(() => location.reload());
});
