// Round clock in seconds. `now` is injectable so tests can drive it.
export function createRoundTimer({ limit, now = () => performance.now() / 1000 }) {
  let startedAt = 0, pausedAt = null, pausedTotal = 0;
  const t = {
    get paused() { return pausedAt !== null; },
    start() { startedAt = now(); pausedAt = null; pausedTotal = 0; },
    pause() { if (pausedAt === null) pausedAt = now(); },
    resume() { if (pausedAt !== null) { pausedTotal += now() - pausedAt; pausedAt = null; } },
    elapsed() { return (pausedAt ?? now()) - startedAt - pausedTotal; },
    remaining() { return limit == null ? null : Math.max(0, limit - t.elapsed()); },
    expired() { return limit != null && t.elapsed() >= limit; },
  };
  return t;
}
