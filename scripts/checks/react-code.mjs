export const page = "buttons";

/** A block with a data-demo-react script shows a React tab with a Copy button after the HTML one. */
export default async function checkReactCode(page, where, fail) {
  const got = await page.evaluate(() => {
    const block = document.getElementById("components-buttons");
    const heads = [...block.querySelectorAll(":scope > .demo-code .sd-code-head")].map((h) => h.firstChild.textContent.trim());
    const pre = block.querySelector(":scope > .demo-code pre[id$='-react']");
    const copy = pre && block.querySelector(`[data-sd-copy="#${pre.id}"]`);
    return {
      heads,
      imports: !!pre && pre.textContent.startsWith('import { Button } from "signal-design/react";'),
      copy: !!copy,
      leaked: block.querySelector(":scope > .demo-code pre:not([id$='-react'])").textContent.includes("signal-design/react"),
      scriptKept: !!block.querySelector(":scope > script[data-demo-react]"),
    };
  });
  if (got.heads.join() !== "HTML,React") fail(where, `code heads ${got.heads}`);
  if (!got.imports) fail(where, "React code does not start with the import");
  if (!got.copy) fail(where, "React tab has no Copy button");
  if (got.leaked) fail(where, "React code leaked into the HTML snippet");
}
