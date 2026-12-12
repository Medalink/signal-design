import { mountMachine } from "../src/js/machine.js";

export function mountMachineDemo(figure, spec, toggle = figure.querySelector("[data-machine-toggle]")) {
  const machine = mountMachine(figure, spec);
  if (toggle) {
    const label = () => {
      toggle.textContent = machine.playing ? "Pause" : "Play";
    };
    figure.addEventListener("sd:machine", ({ detail }) => {
      if (detail.type === "state") label();
    });
    toggle.addEventListener("click", () => machine.toggle());
    label();
  }
  return machine;
}
