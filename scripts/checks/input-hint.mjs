export const page = "input-hint";

export default async function checkInputHint(page, where, fail) {
  const errors = await page.evaluate(async () => {
    const errors = [];
    const is = (got, want, what) => JSON.stringify(got) !== JSON.stringify(want) && errors.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
    const dirty = "  tok\u200Ben\u00A0x\t\u00A0 ";
    const clean = "token x";

    const seeded = document.getElementById("f-token");
    is(!!seeded.parentElement.querySelector(".sd-input-hint"), true, "a prefilled value shows its hint on init");

    const wrap = document.createElement("div");
    wrap.innerHTML = '<input id="ih-probe" data-sd-input-hint aria-describedby="ih-author"><textarea id="ih-area" data-sd-input-hint="whitespace"></textarea>';
    document.body.append(wrap);
    const input = wrap.querySelector("#ih-probe");
    const area = wrap.querySelector("#ih-area");
    const hintOf = (el) => el.nextElementSibling?.classList.contains("sd-input-hint") ? el.nextElementSibling : null;

    input.value = "token";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    is(hintOf(input), null, "no hint for a clean value");

    input.value = dirty;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const hint = hintOf(input);
    is(!!hint, true, "a hint follows a dirty value");
    if (!hint) return errors;
    is(hint.getAttribute("role"), "status", "hint role");
    is(hint.dataset.tone, "warning", "hint tone");
    const text = hint.querySelector(".sd-input-hint-text").textContent;
    for (const word of ["leading", "trailing", "tabs", "non-breaking", "zero-width"]) if (!text.includes(word)) errors.push(`hint text misses ${word}: ${text}`);
    is(input.getAttribute("aria-describedby"), `ih-author ${hint.id}`, "aria-describedby keeps the author's id and adds the hint's");

    area.value = "line one\nline two ";
    area.dispatchEvent(new Event("input", { bubbles: true }));
    const areaText = hintOf(area)?.textContent ?? "";
    is(areaText.includes("line breaks"), false, "a textarea does not flag line breaks");
    is(areaText.includes("trailing"), true, "a textarea flags trailing spaces");

    const seen = [];
    input.addEventListener("input", () => seen.push("input"));
    input.addEventListener("change", () => seen.push("change"));
    hint.querySelector(".sd-input-hint-fix").click();
    await wait();
    is(input.value, clean, "Clean strips the invisible characters");
    is(seen, ["input", "change"], "Clean dispatches input then change");
    is(hintOf(input), null, "Clean removes the hint");
    is(input.getAttribute("aria-describedby"), "ih-author", "only the hint's id leaves aria-describedby");
    is(document.activeElement === input, true, "Clean focuses the input");

    wrap.remove();
    return errors;
  });
  for (const error of errors) fail(where, error);
}
