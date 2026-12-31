/**
 * What a network that changed under a run looks like, shared by the sweep
 * (scripts/check.mjs) and the axe audit (scripts/a11y.mjs).
 *
 * Many pages loading at once can fill the dev server's accept queue, and
 * Windows refuses a connection then instead of queuing it. A network change
 * (a bridge or veth pair made or removed on the machine) aborts in-flight
 * loads with ERR_NETWORK_CHANGED. A font face it kills mid-fetch shows no
 * network text of its own, only an `error` status in the fonts rule's FAIL
 * line. A burst can also starve a page's first requests past the settle
 * window without any of them failing; the settle throw names that itself. The
 * busy-host marker the warm-window timing check appends matches too: the job
 * re-runs on a fresh page and still fails when every attempt loses the budget;
 * the check's waits failure carries no marker and fails on the first pass.
 * WebKit words a module script whose fetch the server dropped as "Cannot load
 * <url> due to access control checks" and "Importing a module script failed"
 * (2026-12-08, lab 8983448: two pages of a 16-wide sweep); a real CORS refusal
 * repeats on every attempt and still fails.
 */
export const transient = /ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_NETWORK_CHANGED|Could not connect to server|fonts:.*:error|network did not settle|busy host|due to access control checks|Importing a module script failed/;

/**
 * How many attempts a job that keeps meeting transient errors gets. One retry
 * is not always enough: the machine's network can churn for a whole sweep —
 * veth pairs made and removed as other rings start and stop — and kill
 * in-flight loads on the second attempt too. A failure that repeats past the
 * last attempt still fails and is logged; a page that saw no transient error
 * never retries at all.
 */
export const TRANSIENT_ATTEMPTS = 4;

export const STALL_MS = 1000;

const stallSinks = new WeakMap();

/**
 * Watches a page for a load that a network change or a refused connection
 * killed: a failed request or a console error that matches `transient`.
 * Attach it before the page navigates. `met` lists what it saw, in order;
 * `stop()` detaches it.
 */
export function watchTransient(page) {
  const met = [];
  const onFailed = (request) => {
    const text = request.failure()?.errorText ?? "";
    if (transient.test(text)) met.push(`${text} on ${request.url()}`);
  };
  const onConsole = (message) => {
    if (message.type() === "error" && transient.test(message.text())) met.push(`console: ${message.text()}`);
  };
  page.on("requestfailed", onFailed);
  page.on("console", onConsole);
  return {
    met,
    stop() {
      page.off("requestfailed", onFailed);
      page.off("console", onConsole);
    },
  };
}

/**
 * Watches a page's real clock for gaps that reach `STALL_MS`. A renderer the
 * host deschedules or pages out misses its timers, and every fixed wait a
 * check makes in that time is lost; on 2026-12-31 the lab's rerun of 7b44b73
 * failed "Escape closes a card opened by focus" this way, reproduced by
 * stopping the renderer 3.5 s after the key.
 *
 * Installed once per page because check.mjs reuses pages across jobs
 * (`job.reuse`) and `exposeBinding` throws if registered twice. The init
 * script goes on the context so it runs before a `page.clock`'s script,
 * which Playwright registers on the context. Each call swaps in a fresh
 * `met` array; `stop()` clears it.
 */
export async function watchStalls(page) {
  const met = [];
  if (!stallSinks.has(page)) {
    await page.exposeBinding("__sdCheckStall", (_source, ms) => {
      stallSinks.get(page)?.push(ms);
    });
    await page.context().addInitScript((limit) => {
      const now = performance.now.bind(performance);
      const every = setInterval.bind(globalThis);
      let last = now();
      every(() => {
        const at = now();
        const gap = at - last;
        last = at;
        if (gap >= limit) globalThis.__sdCheckStall?.(Math.round(gap));
      }, 100);
    }, STALL_MS);
  }
  stallSinks.set(page, met);
  return {
    met,
    stop() {
      if (stallSinks.get(page) === met) stallSinks.set(page, null);
    },
  };
}
