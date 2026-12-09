// A new version of the app is ready. A page opened moments ago, before the user did anything, simply reloads;
// otherwise the user is offered a refresh, so nothing they are reading jumps away.
export const updateAction = ({ startedAt, interacted, now = Date.now() }) =>
  !interacted && now - startedAt < 10_000 ? 'reload' : 'bar';
