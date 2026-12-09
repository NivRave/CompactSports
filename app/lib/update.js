// A new version of the app is ready. A page opened moments ago, before the user did anything, simply reloads;
// otherwise the user is offered a refresh, so nothing they are reading jumps away.
// reloadedBefore: this tab already reloaded for an update; while a deploy is still spreading, files can flip
// between versions, so a second reload could become a loop.
export const updateAction = ({ startedAt, interacted, now = Date.now(), reloadedBefore = false }) =>
  !interacted && !reloadedBefore && now - startedAt < 10_000 ? 'reload' : 'bar';
