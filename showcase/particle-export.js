export function mountParticleExport() {
  const byId = (id) => document.getElementById(`particle-${id}`);
  const run = byId("export");
  const cancel = byId("stop");
  const progress = byId("progress");
  const file = byId("file");
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute("data-paused", entry.intersectionRatio < 0.5);
  }, { threshold: 0.5 });
  document.querySelectorAll(".particle-jobs .sd-arcs").forEach((arc) => visible.observe(arc));
  let timer;
  function show(value, state) {
    const busy = timer !== undefined;
    if (run.ariaBusy !== String(busy)) {
      run.ariaBusy = progress.ariaBusy = String(busy);
      cancel.disabled = !busy;
      file.readOnly = busy;
    }
    const label = byId("status");
    if (label.textContent !== state) label.textContent = state;
    byId("percent").textContent = `${value}%`;
    progress.setAttribute("aria-valuenow", value);
    progress.style.setProperty("--value", value);
    progress.dataset.tone = value === 100 ? "success" : "accent";
  }
  function stop(value, state) {
    clearInterval(timer);
    timer = undefined;
    if (document.activeElement === cancel) run.focus({ preventScroll: true });
    show(value, state);
  }
  run.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (timer !== undefined) return;
    const name = file.value.trim();
    if (!name) {
      show(0, "Enter a file name");
      file.focus();
      return;
    }
    let value = 0;
    timer = setInterval(() => {
      value += 2;
      if (value === 100) return stop(value, "Export complete");
      show(value, value < 70 ? `Preparing ${name}` : `Writing ${name}`);
    }, 100);
    show(0, `Preparing ${name}`);
  });
  cancel.addEventListener("click", () => stop(0, "Export canceled"));
}
