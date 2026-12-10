/**
 * A browser sweep's share of the machine, for scripts/check.mjs,
 * scripts/a11y.mjs, scripts/perf.mjs and `signal-design check`: its turn in
 * the machine's build queue (`fleet slot`) and how many pages it opens at once.
 *
 * On 2026-12-10 three sweeps ran at once on medaware beside its builds, one of
 * them with --jobs 32: about 150 browser processes held 25.8 GB of 31, with
 * 15 GB in swap and a load of 76, and timing checks failed on a machine in
 * that state.
 */
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, readFileSync } from "node:fs";
import { availableParallelism, freemem, constants as osConstants } from "node:os";
import { delimiter, join, relative } from "node:path";

/** Set to 1 when the sweep already holds a slot, or should run without one. */
export const IN_SLOT = "SIGNAL_DESIGN_IN_SLOT";

export const GB = 2 ** 30;
export const MB = 2 ** 20;

/** Roster's `fleet` on the PATH, told apart from another tool of that name (Rancher's) by the queue it lists; null when there is none. */
function fleetOnPath() {
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter(Boolean)) {
    const fleet = join(dir, "fleet");
    try {
      accessSync(fleet, constants.X_OK);
    } catch {
      continue;
    }
    const list = spawnSync(fleet, ["slot", "--list", "--json"], { encoding: "utf8", timeout: 15_000 });
    try {
      const queue = JSON.parse(list.stdout);
      return list.status === 0 && typeof queue.self === "string" && Number.isInteger(queue.slots) ? fleet : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** `fleet slot -- …` or `fleet quiet -- …`, with or without the node that runs fleet.mjs in front, as ps prints it. */
const SLOT_HOLDER = /^(?:\S*node\S*\s+)?\S*fleet(?:\.mjs)?\s+(?:slot|quiet)\s/;

/** Whether a process above this one already holds the machine: a `fleet slot` running its command (the lab ring's step, an agent's hand-run slot) or a `fleet quiet` window, whose frozen jobs would keep a new slot waiting until the window ends. */
function underSlot() {
  const ps = spawnSync("ps", ["-A", "-o", "pid=,ppid=,args="], { encoding: "utf8" });
  if (ps.status !== 0) return false;
  const procs = new Map();
  for (const line of ps.stdout.split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (m) procs.set(Number(m[1]), { ppid: Number(m[2]), args: m[3] });
  }
  for (let pid = process.ppid, hops = 0; pid > 1 && hops < 64; hops++) {
    const proc = procs.get(pid);
    if (!proc) return false;
    if (SLOT_HOLDER.test(proc.args)) return true;
    pid = proc.ppid;
  }
  return false;
}

/**
 * Runs this script again through `fleet slot` and exits with its code, when
 * `fleet` is on the PATH and nothing above already holds a slot; otherwise
 * returns at once. The slot's I/O hold is off (FLEET_SLOT_IO_HOLD_S=0): it
 * stops a running job for up to 180 s, and a sweep stopped mid-page fails on
 * its page timeouts. The command starts with `env` so fleet keeps it on this
 * machine: while the owner games, fleet sends a bare `node scripts/check.mjs`
 * elsewhere, where the sweep's localhost URL reaches nothing. Not on Windows,
 * where fleet is reached through fleet.cmd.
 */
export async function takeTurn(name) {
  if (process.platform === "win32" || process.env[IN_SLOT] === "1") return;
  const fleet = fleetOnPath();
  if (!fleet || underSlot()) return;
  console.log(`${name}: joining this machine's build queue (fleet slot --list shows it); ${IN_SLOT}=1 runs without it`);
  const script = relative(process.cwd(), process.argv[1]);
  const child = spawn(fleet, ["slot", "--", "env", process.execPath, ...process.execArgv, script.startsWith("..") ? process.argv[1] : script, ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, FLEET_SLOT_IO_HOLD_S: "0", [IN_SLOT]: "1" },
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
  const code = await new Promise((resolve) => {
    child.on("error", (error) => {
      console.log(`FAIL ${name}: fleet slot did not start: ${error.message}`);
      resolve(1);
    });
    child.on("exit", (status, signal) => resolve(status ?? 128 + (osConstants.signals[signal] ?? 0)));
  });
  process.exit(code);
}

/** Bytes the machine can hand out without swapping: MemAvailable on Linux, free plus inactive and purgeable pages on macOS. */
function availableMemory() {
  if (process.platform === "linux") {
    try {
      const kb = /^MemAvailable:\s+(\d+) kB/m.exec(readFileSync("/proc/meminfo", "utf8"))?.[1];
      if (kb) return Number(kb) * 1024;
    } catch {}
  }
  if (process.platform === "darwin") {
    const vm = spawnSync("vm_stat", { encoding: "utf8" }).stdout ?? "";
    const pageSize = Number(/page size of (\d+) bytes/.exec(vm)?.[1]);
    const pages = (label) => Number(new RegExp(`^${label}:\\s+(\\d+)`, "m").exec(vm)?.[1] ?? 0);
    if (pageSize) return (pages("Pages free") + pages("Pages inactive") + pages("Pages purgeable")) * pageSize;
  }
  return freemem();
}

/** Half the CPUs, at most 16: the page count a sweep starts from before memory has its say. */
export const halfTheCpus = () => Math.max(1, Math.min(16, Math.floor(availableParallelism() / 2)));

/**
 * How many pages a sweep opens at once: `asked` (its --jobs) or `preset`,
 * lowered to what the available memory holds after `fixed` for the browsers
 * and the script itself and `spare` left for the rest of the machine, at
 * `perPage` for each page open. Prints the count and why.
 */
export function pagesAtOnce(name, { asked, preset, fixed, perPage, spare = 4 * GB }) {
  const wanted = asked ?? preset;
  const free = availableMemory();
  const fits = Math.max(1, Math.floor((free - fixed - spare) / perPage));
  const count = Math.min(wanted, fits);
  const gb = (bytes) => `${(bytes / GB).toFixed(1)} GB`;
  const from = asked ? `--jobs ${asked}` : `the default ${preset}`;
  const memory = `${gb(free)} available holds ${fits} at ${Math.round(perPage / MB)} MB a page, after ${gb(fixed)} for the browsers and ${gb(spare)} kept free`;
  console.log(`${name}: ${count} ${count === 1 ? "page" : "pages"} at once (${from}${count < wanted ? " lowered" : ""}: ${memory})`);
  return count;
}
