// D0 spike: can a Cloudflare Worker read ESPN's scoreboard? Deploy this as a throwaway Worker
// (see relay/README.md, "D0 spike"), open its URL, then delete the Worker.
// If it answers "ESPN reachable", a scheduled-Worker relay is possible; otherwise keep the home relay.
export default {
  async fetch() {
    const url = 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard';
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const text = await res.text();
      let events = null;
      try { events = JSON.parse(text).events?.length ?? null; } catch { /* not JSON */ }
      const ok = res.ok && events !== null;
      return new Response(`${ok ? 'ESPN reachable' : 'ESPN blocked'}: HTTP ${res.status}, events: ${events}\n`, { headers: { 'Content-Type': 'text/plain' } });
    } catch (e) {
      return new Response(`ESPN blocked: ${e.message}\n`, { headers: { 'Content-Type': 'text/plain' } });
    }
  },
};
