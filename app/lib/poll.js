export const backoffDelay = (fails, everyMs) => Math.min(everyMs * 2 ** fails, 300_000);

// run() resolves true to poll again, false to stop; a rejection retries with backoff.
// Nothing is scheduled while the page is hidden; becoming visible runs at once.
export function startPoll(run, everyMs, { doc = document, setT = setTimeout, clearT = clearTimeout } = {}) {
  let timer = null, fails = 0, stopped = false, running = false;

  const schedule = ms => { if (!stopped && !doc.hidden) timer = setT(tick, ms); };
  const cancel = () => { if (timer !== null) clearT(timer); timer = null; };

  async function tick() {
    timer = null;
    if (stopped || running) return;
    running = true;
    try {
      const again = await run();
      fails = 0;
      if (again) schedule(everyMs);
    } catch {
      fails++;
      schedule(backoffDelay(fails, everyMs));
    } finally {
      running = false;
    }
  }

  const onVisibility = () => (doc.hidden ? cancel() : (cancel(), tick()));
  doc.addEventListener('visibilitychange', onVisibility);
  tick();

  return () => { stopped = true; cancel(); doc.removeEventListener('visibilitychange', onVisibility); };
}
