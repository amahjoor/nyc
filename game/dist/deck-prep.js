// Large decks cross tile boundaries. Coalesce exact duplicates while the
// next cells arrive. A failed worker leaves the regular solver in charge.
export function prepareDecks(surveys, {
  start = () => new Worker(new URL('./deck-worker.js', import.meta.url), { type: 'module', name: 'NYC bridge surfaces' }),
  timeout = 8000,
} = {}) {
  const recent = new Map(), pending = new Map();
  let worker, next = 0, stopped = false;

  function stop() {
    stopped = true;
    worker?.terminate();
    for (const { resolve, timer } of pending.values()) { clearTimeout(timer); resolve(); }
    pending.clear(); recent.clear();
  }

  function solve(feature) {
    const key = JSON.stringify(feature);
    if (recent.has(key)) return recent.get(key);
    const result = new Promise(resolve => {
      try {
        if (!worker) {
          worker = start();
          worker.onmessage = ({ data }) => {
            const job = pending.get(data?.ticket);
            if (!job) return;
            pending.delete(data.ticket); clearTimeout(job.timer);
            job.resolve(data.survey);
          };
          worker.onerror = event => { event.preventDefault?.(); stop(); };
          worker.onmessageerror = stop;
        }
        const ticket = ++next;
        pending.set(ticket, { resolve, timer: setTimeout(stop, timeout) });
        worker.postMessage({ ticket, feature });
      } catch { stop(); resolve(); }
    });
    if (!stopped) {
      recent.set(key, result);
      if (recent.size > 16) recent.delete(recent.keys().next().value);
    }
    return result;
  }

  return {
    async prime(features, signal) {
      if (stopped || signal.aborted) return;
      const jobs = [];
      for (const feature of features) {
        if (stopped || (feature?.polygon?.length ?? 0) < 64 || surveys.has(feature)) continue;
        jobs.push(solve(feature).then(survey => {
          if (!signal.aborted && !stopped && survey !== undefined) surveys.set(feature, survey);
        }));
      }
      await Promise.all(jobs);
    },
    dispose: stop,
  };
}
