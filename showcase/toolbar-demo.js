export function mountToolbar(bar) {
  const buttons = [...bar.querySelectorAll("button")];
  const formats = buttons.filter((button) => button.hasAttribute("aria-pressed"));
  const undo = bar.querySelector("[data-undo]");
  const redo = bar.querySelector("[data-redo]");
  const sample = bar.nextElementSibling;
  const text = sample.lastElementChild.textContent;
  const past = [];
  const future = [];

  const focus = (button) => {
    for (const other of buttons) other.tabIndex = other === button ? 0 : -1;
    button.focus();
  };
  const read = () => formats.filter((button) => button.getAttribute("aria-pressed") === "true");
  const render = (selected) => {
    for (const button of formats) button.setAttribute("aria-pressed", String(selected.includes(button)));
    if (undo) undo.disabled = !past.length;
    if (redo) redo.disabled = !future.length;
    const block = selected.find((button) => button.dataset.block);
    const line = document.createElement(block?.dataset.block ?? "p");
    line.textContent = text;
    for (const button of selected) {
      if (!button.dataset.mark) continue;
      const mark = document.createElement(button.dataset.mark);
      mark.append(...line.childNodes);
      line.append(mark);
    }
    sample.lastElementChild.replaceWith(line);
  };
  render(read());

  bar.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    const current = read();
    if (button === undo || button === redo) {
      const [from, to] = button === undo ? [past, future] : [future, past];
      to.push(current);
      render(from.pop());
    } else if (formats.includes(button)) {
      if (button.dataset.block && current.includes(button)) return focus(button);
      if (undo) past.push(current);
      future.length = 0;
      if (button.dataset.block) render([...current.filter((item) => !item.dataset.block), button]);
      else render(current.includes(button) ? current.filter((item) => item !== button) : [...current, button]);
    }
    focus(button.disabled ? (button === undo ? redo : undo) : button);
  });

  bar.addEventListener("keydown", (event) => {
    const enabled = buttons.filter((button) => !button.disabled);
    const at = enabled.indexOf(document.activeElement);
    const next = { ArrowRight: enabled[at + 1] ?? enabled[0], ArrowLeft: enabled[at - 1] ?? enabled.at(-1), Home: enabled[0], End: enabled.at(-1) }[event.key];
    if (!next || at < 0) return;
    event.preventDefault();
    focus(next);
  });
}
