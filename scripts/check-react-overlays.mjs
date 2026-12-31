/**
 * Behavior checks for what a React app needs from dialogs, tooltips and menus:
 * the dialog title as a heading, focus on open, dismissal by Escape and by the
 * backdrop on their own, a disabled bare switch, tooltips that share the page,
 * and a second right-click. Called from checkReact in check-react.mjs:
 *   checkReactOverlays(page, base) -> { errors, passed }
 * Run alone, in each engine with its pass count and time:
 *   node scripts/check-react-overlays.mjs http://localhost:5194/ [--engine chromium|webkit]
 */
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { armTipClock } from "./tip-clock.mjs";

const dialogSource = readFileSync(fileURLToPath(new URL("../src/js/dialog.js", import.meta.url)), "utf8");

export async function checkReactOverlays(page, base) {
  const errors = [];
  let passed = 0;
  const expect = (ok, message) => (ok ? passed++ : errors.push(message));
  const browserErrors = [];
  page.on("console", (m) => m.type() === "error" && browserErrors.push(m.text()));
  page.on("pageerror", (e) => browserErrors.push(e.message));
  const until = (fn, arg, timeout = 2000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);

  await page.setViewportSize({ width: 1280, height: 900 });
  try {
    await page.goto(`${base}react.html`);
    await page.waitForSelector("#react-dialog-options");
  } catch (error) {
    // A load killed by a transient network error would otherwise surface as a
    // bare selector timeout; name what the page reported, so the sweep's
    // retry-once sees the transient error and runs the suite again.
    throw browserErrors.length ? new Error(`react.html did not load: ${browserErrors.join(" | ")}`) : error;
  }

  // From the keyboard: WebKit does not focus a button on click, so only a focused opener gets focus back.
  const open = async (scope, label) => {
    const opener = page.locator(scope).getByRole("button", { name: label, exact: true });
    await opener.scrollIntoViewIfNeeded();
    await opener.focus();
    await page.keyboard.press("Enter");
  };
  const shut = () => until(() => !document.querySelector("dialog[open]"), null);

  /* ---- Dialog title is a heading ---- */
  await open("#react-dialog", "Dialog");
  await until(() => document.querySelector("dialog[open]"), null);
  const main = page.getByRole("dialog", { name: "Request changes on ACME-421?" });
  const heading = main.getByRole("heading", { name: "Request changes on ACME-421?" });
  expect(await heading.count() === 1, "the DialogHeader title is a heading inside the dialog, named by its text");
  expect(await heading.count() === 1 && await heading.evaluate((el) => el.tagName === "H2" && el.id === el.closest("dialog").getAttribute("aria-labelledby")), "the heading is an h2 and the dialog's aria-labelledby points at it");
  const lookOf = () => page.evaluate(() => {
    const header = document.querySelector("dialog[open] .sd-dialog-head");
    const title = header.firstElementChild;
    const style = getComputedStyle(title);
    const parent = getComputedStyle(header);
    const differs = ["fontSize", "lineHeight", "fontWeight", "letterSpacing", "color", "textTransform", "fontFamily"].filter((key) => style[key] !== parent[key]);
    const old = document.createElement("span");
    old.textContent = title.textContent;
    const clone = header.cloneNode(true);
    clone.firstElementChild.replaceWith(old);
    header.after(clone);
    const heights = [header.getBoundingClientRect().height, clone.getBoundingClientRect().height];
    const widths = [title.getBoundingClientRect().width, old.getBoundingClientRect().width];
    clone.remove();
    return { differs, margins: [style.marginTop, style.marginBottom], heights, widths };
  });
  const look = await lookOf();
  expect(look.differs.length === 0 && look.margins.join() === "0px,0px", `the heading looks like the span it replaced: inherits its type and has no margin, got ${JSON.stringify(look)}`);
  expect(Math.abs(look.heights[0] - look.heights[1]) <= 0.5 && Math.abs(look.widths[0] - look.widths[1]) <= 0.5, `the header is as tall and the title as wide as with a span, got ${JSON.stringify(look)}`);
  await page.keyboard.press("Escape");
  await shut();

  await open("#react-dialog-options", "Heading level");
  await until(() => document.querySelector("dialog[open]"), null);
  const levelThree = page.getByRole("dialog", { name: "Level three title" });
  expect(await levelThree.getByRole("heading", { name: "Level three title", level: 3 }).count() === 1, "as=\"h3\" makes the title a level three heading");
  const levelLook = await lookOf();
  expect(levelLook.differs.length === 0 && levelLook.margins.join() === "0px,0px", `a title at another level looks the same, got ${JSON.stringify(levelLook)}`);
  await page.keyboard.press("Escape");
  await shut();

  /* ---- Focus on open ---- */
  // Each dialog has a button before the field, so the field is not what the browser would focus first.
  const focusOn = (selector) => until((sel) => document.querySelector(sel) === document.activeElement, selector);
  const said = (selector) => page.evaluate((sel) => document.activeElement?.matches(sel) ? sel : `${document.activeElement?.tagName} ${document.activeElement?.textContent}`, selector);
  const reopens = async (opener, field, what) => {
    await open("#react-dialog-options", opener);
    expect(await focusOn(field), `${what} has focus when the dialog opens, got ${await said(field)}`);
    await page.keyboard.press("Escape");
    await shut();
    expect(await until((name) => document.activeElement?.textContent === name, opener), `closing returns focus to ${opener}`);
  };

  await reopens("Autofocus field", 'dialog[aria-label="Autofocus field"] input', "an Input with autoFocus, not the first field,");
  await open("#react-dialog-options", "Autofocus field");
  expect(await focusOn('dialog[aria-label="Autofocus field"] input'), "an Input with autoFocus has focus again when the dialog opens a second time");
  await page.keyboard.press("Escape");
  await shut();

  const native = 'dialog[aria-label="Autofocus native field"]';
  await reopens("Autofocus native field", `${native} input`, "a native input with autoFocus in a dialog that unmounts on close");
  expect(await until((sel) => document.querySelector(sel).children.length === 0, native), "the children unmount once the dialog has faded out");
  await open("#react-dialog-options", "Autofocus native field");
  expect(await focusOn(`${native} input`), "a native input with autoFocus has focus when the dialog mounts it again");
  await page.keyboard.press("Escape");
  await shut();

  const marked = 'dialog[aria-label="Autofocus marked"]';
  await reopens("Autofocus marked", `${marked} [data-autofocus]`, "the data-autofocus button, not the first button,");
  await open("#react-dialog-options", "Autofocus marked");
  expect(await focusOn(`${marked} [data-autofocus]`), "the data-autofocus button has focus when the dialog opens a second time");
  await page.keyboard.press("Escape");
  await shut();

  const mounted = 'dialog[aria-label="Mounted open"]';
  await open("#react-dialog-options", "Mount open");
  expect(await focusOn(`${mounted} input`), `a native input with autoFocus has focus in a dialog that mounts already open, got ${await said(`${mounted} input`)}`);
  expect(await page.evaluate((sel) => document.querySelector(sel).open, mounted), "a dialog that mounts already open is open");
  await page.keyboard.press("Escape");
  await shut();
  expect(await until((sel) => document.querySelector(sel) === null, mounted), "closing a dialog that was mounted open lets its owner unmount it");

  /* ---- Escape and the backdrop on their own ---- */
  // Each way of switching them, and what each one leaves open. A dialog that refuses is pressed twice, because a
  // browser may close a dialog on a second Escape that nothing has answered.
  const pause = (ms) => page.waitForTimeout(ms);
  const dismissals = async (pass) => {
    for (const [name, escape, backdrop] of [
      ["Escape only", true, false],
      ["Backdrop only", false, true],
      ["Neither", false, false],
      ["Static with Escape", true, false],
      ["Static with backdrop", false, true],
    ]) {
      const sel = `dialog[aria-label="${name}"]`;
      const isOpen = () => page.evaluate((s) => document.querySelector(s).open, sel);
      const opened = async () => {
        await open("#react-dialog-options", name);
        return until((s) => document.querySelector(s).open, sel);
      };
      expect(await opened(), `${pass}${name} opens`);
      await page.keyboard.press("Escape");
      if (escape) expect(await until((s) => !document.querySelector(s).open, sel), `${pass}${name}: Escape closes it`);
      else {
        await pause(250);
        expect(await isOpen(), `${pass}${name}: Escape leaves it open`);
        await page.keyboard.press("Escape");
        await pause(250);
        expect(await isOpen(), `${pass}${name}: a second Escape leaves it open`);
      }
      if (!await isOpen()) await opened();
      await page.mouse.click(4, 4);
      if (backdrop) expect(await until((s) => !document.querySelector(s).open, sel), `${pass}${name}: a click on the backdrop closes it`);
      else {
        await pause(250);
        const stayed = await isOpen();
        expect(stayed, `${pass}${name}: a click on the backdrop leaves it open`);
        if (stayed) {
          await page.locator(sel).getByRole("button", { name: "Done" }).click();
          expect(await until((s) => !document.querySelector(s).open, sel), `${pass}${name}: its own button still closes it`);
        }
      }
      await shut();
    }
  };
  await dismissals("");

  // The same dialogs on a page that also runs init(): its document handlers read data-sd-static, and must leave
  // open what the dialog's own props leave open. This loads src/js/dialog.js and wires them as src/js/index.js does.
  await page.addScriptTag({ type: "module", content: `${dialogSource}
window.__sdDialog = { onDialogClick, onDialogKeydown };` });
  await page.waitForFunction(() => window.__sdDialog);
  await page.evaluate(() => {
    document.addEventListener("click", window.__sdDialog.onDialogClick);
    document.addEventListener("keydown", window.__sdDialog.onDialogKeydown);
  });
  try {
    await dismissals("with init(): ");
    // The handlers on their own, on a dialog that is not React's: what each value of data-sd-static leaves open.
    const bare = await page.evaluate(() => {
      const out = {};
      for (const value of [undefined, "", "escape", "backdrop"]) {
        const dialog = document.createElement("dialog");
        if (value !== undefined) dialog.dataset.sdStatic = value;
        dialog.innerHTML = "<button>x</button>";
        document.body.append(dialog);
        dialog.showModal();
        dialog.querySelector("button").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        const escape = !dialog.open;
        if (!dialog.open) dialog.showModal();
        dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 2, clientY: 2 }));
        out[String(value)] = { escape, backdrop: !dialog.open };
        dialog.close();
        dialog.remove();
      }
      return out;
    });
    for (const [value, escape, backdrop] of [["undefined", true, true], ["", false, false], ["escape", false, true], ["backdrop", true, false]]) {
      expect(bare[value].escape === escape, `data-sd-static=${JSON.stringify(value)}: the init() handler ${escape ? "closes" : "leaves open"} a dialog on Escape, got ${JSON.stringify(bare[value])}`);
      expect(bare[value].backdrop === backdrop, `data-sd-static=${JSON.stringify(value)}: the init() handler ${backdrop ? "closes" : "leaves open"} a dialog on a backdrop click, got ${JSON.stringify(bare[value])}`);
    }
  } finally {
    await page.evaluate(() => {
      document.removeEventListener("click", window.__sdDialog.onDialogClick);
      document.removeEventListener("keydown", window.__sdDialog.onDialogKeydown);
    });
  }

  /* ---- Tooltips share the page ---- */
  // Real mouse moves: a tooltip answers pointer events, and delays are what is under test.
  const group = page.locator("#react-tooltip-group");
  const trigger = (name) => group.getByRole("button", { name, exact: true });
  const tipsNow = () => page.evaluate(() => [...document.querySelectorAll("body > [role=tooltip]:not([data-leaving])")].map((tip) => tip.textContent));
  // A timed step finds its target first, so its window is spent on pointer moves, not lookups.
  const centerOf = async (target) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const moveTo = ({ x, y }) => page.mouse.move(x, y);
  const hoverOn = async (target) => moveTo(await centerOf(target));
  const away = () => page.mouse.move(2, 2);
  const shows = (text, timeout) => until((t) => [...document.querySelectorAll("body > [role=tooltip]")].some((tip) => tip.textContent === t), text, timeout);
  const gone = (timeout = 3000) => until(() => !document.querySelector("body > [role=tooltip]"), null, timeout);
  // Leave, let any tip go, and wait out the warm window, so the next hover starts cold.
  const cold = async () => {
    await away();
    await gone();
    await pause(450);
  };
  await trigger("First").scrollIntoViewIfNeeded();
  await cold();

  const coldShownAfter = await armTipClock(trigger("First"));
  await hoverOn(trigger("First"));
  const coldWaited = await coldShownAfter(2500);
  expect(coldWaited === null || coldWaited >= 300, `a hover from cold waits for the delay, its tip showed ${Math.round(coldWaited)}ms after the pointer arrived`);
  expect(await shows("First tip", 2500), "a hover from cold shows its tip once the delay is up");

  await hoverOn(trigger("Second"));
  expect(await shows("Second tip", 300), "moving from an open tip to another trigger shows that trigger's tip at once, past its 600ms delay");
  expect((await tipsNow()).join() === "Second tip", `only one tip is open, got ${JSON.stringify(await tipsNow())}`);

  const firstAt = await centerOf(trigger("First"));
  const secondEl = await trigger("Second").elementHandle();
  const firstEl = await trigger("First").elementHandle();
  const warmSteps = async () => {
    await page.evaluate(([second, first]) => {
      window.__sdWarmTip?.cleanup?.();
      const state = (window.__sdWarmTip = { left: null, entered: null, shown: null, cleanup: null });
      const onLeave = () => { state.left = performance.now(); };
      const onEnter = () => { state.entered = performance.now(); };
      second.addEventListener("pointerleave", onLeave, { once: true });
      first.addEventListener("pointerenter", onEnter, { once: true });
      const watch = new MutationObserver(() => {
        if (state.entered === null) return;
        const tip = [...document.querySelectorAll("body > [role=tooltip]:not([data-leaving])")].find((el) => el.textContent === "First tip");
        if (!tip) return;
        state.shown = performance.now();
        watch.disconnect();
      });
      watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-leaving"] });
      state.cleanup = () => {
        second.removeEventListener("pointerleave", onLeave);
        first.removeEventListener("pointerenter", onEnter);
        watch.disconnect();
      };
    }, [secondEl, firstEl]);
    await away();
    await moveTo(firstAt);
    await until(() => window.__sdWarmTip.shown !== null, null, 2500);
    return page.evaluate(() => {
      const s = window.__sdWarmTip;
      s.cleanup?.();
      return {
        gap: s.left !== null && s.entered !== null ? s.entered - s.left : null,
        waited: s.entered !== null && s.shown !== null ? s.shown - s.entered : null,
      };
    });
  };
  let warm = await warmSteps();
  for (let attempt = 0; attempt < 3 && (warm.gap === null || warm.gap >= 280); attempt++) {
    await cold();
    await hoverOn(trigger("Second"));
    if (!(await shows("Second tip", 2500))) break;
    warm = await warmSteps();
  }
  const warmGap = warm.gap === null ? "unmeasured" : `${Math.round(warm.gap)} ms`;
  expect(warm.gap !== null && warm.gap < 280, `the pointer moved from Second to First inside the 300 ms warm window, gap was ${warmGap} (busy host; the job re-runs on a fresh page)`);
  expect(warm.waited !== null && warm.waited < 300, `a different trigger reached right after a tip closes shows at once, showed ${warm.waited === null ? "never" : `${Math.round(warm.waited)} ms`} after enter (gap ${warmGap})`);
  await away();
  await pause(50);
  const firstShownAfter = await armTipClock(trigger("First"));
  await hoverOn(trigger("First"));
  const firstWaited = await firstShownAfter(2500);
  expect(firstWaited === null || firstWaited >= 300, `the trigger a tip just closed on waits its delay again, its tip showed ${Math.round(firstWaited)}ms after the pointer arrived`);

  // An engine hiccup can deliver the pointerleave that starts this window's
  // 300 ms so late that the hover still lands inside it (seen once in a
  // WebKit sweep, beside the Escape sequence's own hiccup), so the hover
  // re-runs; a hover that always shows a tip still fails below, so a window
  // that never expires cannot pass by retrying.
  await cold();
  await hoverOn(trigger("Second"));
  await pause(250);
  let waited = (await tipsNow()).length === 0;
  for (let attempt = 0; attempt < 3 && !waited; attempt++) {
    await cold();
    await hoverOn(trigger("Second"));
    await pause(250);
    waited = (await tipsNow()).length === 0;
  }
  expect(waited, "after the warm window a hover waits for the delay again");

  await cold();
  await trigger("First").focus();
  expect(await shows("First tip", 450), "keyboard focus shows the tip without the delay");
  await page.keyboard.press("Escape");
  expect(await gone(), "Escape hides the tip");
  await trigger("First").blur();

  // Escape forgets the warm window. First's tip closes as the pointer leaves, which opens the window for 300 ms; focus
  // then shows Second's tip, and Escape closes it. Without the reset in `dismiss` the window is still open, so the
  // pointer reaching Second shows its tip at once; with it, Second waits its delay. The window is what makes this able
  // to fail, so the steps are timed and the sequence runs again when one pass is spoilt: a busy runner can spend the
  // window on the steps themselves, and an engine hiccup can show the tip inside it, while a too-slow engine or a
  // broken dismissal still fails after the retries.
  await cold();
  await hoverOn(trigger("First"));
  expect(await shows("First tip", 2500), "a hover from cold shows its tip, so leaving it opens the warm window");
  const secondTrigger = await trigger("Second").elementHandle();
  const target = await centerOf(trigger("Second"));
  const clock = () => page.evaluate(() => performance.now());
  const escapeSteps = async () => {
    const began = await clock();
    await away();
    await secondTrigger.focus();
    await page.keyboard.press("Escape");
    // Focus leaves Second before the pointer arrives: a page that loses and regains focus under a busy parallel sweep
    // fires focus again on the element that still has it, and focus shows a tip at once, which is not what this
    // sequence measures. Blurring after Escape closes nothing (the tip is already gone), so the dismissal under test
    // is the same.
    await secondTrigger.evaluate((el) => el.blur());
    await moveTo(target);
    const spent = (await clock()) - began;
    await pause(250);
    const tips = await tipsNow();
    return { spent, waits: tips.length === 0, tips, hasFocus: await page.evaluate(() => document.hasFocus()) };
  };
  let run = await escapeSteps();
  // Two things can spoil one pass of the sequence without saying anything
  // about the dismissal: a busy runner that spends the warm window on the
  // steps themselves (retry those), and a one-off engine hiccup that shows
  // the tip inside the window anyway (seen once in a WebKit sweep). Both
  // re-run the sequence; a run that never fits the budget, or never waits,
  // still fails below, so a real regression cannot pass by retrying.
  for (let attempt = 0; attempt < 3 && (run.spent >= 280 || !run.waits); attempt++) {
    await cold();
    await hoverOn(trigger("First"));
    if (!(await shows("First tip", 2500))) break;
    run = await escapeSteps();
  }
  expect(run.spent < 280, `the steps fit inside the 300 ms warm window, took ${Math.round(run.spent)} ms (busy host; the job re-runs on a fresh page)`);
  expect(run.waits, `after Escape closed a tip the next trigger waits its delay even inside the warm window, got ${JSON.stringify(run.tips)} after ${Math.round(run.spent)} ms of steps (page focused: ${run.hasFocus})`);
  await trigger("Second").blur();

  // At delay 0 too: a tip opened by focus gives way to the one the pointer opens, even in another demo.
  await cold();
  await trigger("Instant").focus();
  expect(await shows("No delay", 450), "focus shows a tip with no delay");
  await hoverOn(page.locator("#react-tooltip").getByRole("button", { name: "Hover or focus me" }));
  expect(await until(() => {
    const now = [...document.querySelectorAll("body > [role=tooltip]")].map((tip) => tip.textContent);
    return now.length === 1 && now[0] === "Approve (a)";
  }, null, 1000), `a tip opened by hover replaces the one opened by focus, got ${JSON.stringify(await tipsNow())}`);
  await cold();
  await trigger("Instant").blur();

  // closeDelay: the tip lingers, can be reached, and is kept by coming back.
  const linger = trigger("Linger");
  // The engine may handle the pointerleave well before the move's reply
  // reaches the test, so a host clock loses the first tens of milliseconds of
  // the closeDelay (seen on WebKit). Stamp the leave and the removal in the
  // page, where the delay actually runs. The stamp repeats, so a probe that
  // landed too late can redo the leave and measure a fresh one.
  await linger.evaluate((el) => {
    window.__linger = {};
    el.addEventListener("pointerleave", () => { window.__linger.left = performance.now(); }, { capture: true });
    const mo = new MutationObserver(() => {
      if (!document.querySelector("body > [role=tooltip]")) window.__linger.gone = performance.now();
    });
    mo.observe(document.body, { childList: true });
  });
  await hoverOn(linger);
  expect(await shows("Stays a moment", 2500), "a tip with a closeDelay shows after its delay");
  // The tip must still be there shortly after the pointer leaves, but a busy
  // runner's probe can arrive after the closeDelay has already run, so the
  // presence is measured in the page against the stamped leave and the leave
  // is redone until a probe lands inside the delay to assert on.
  const lingerStayed = () => page.evaluate(() => {
    const left = window.__linger?.left;
    return { seen: document.querySelector("body > [role=tooltip]") !== null, late: left == null || performance.now() - left > 350 };
  });
  await away();
  let stayed = await lingerStayed();
  for (let attempt = 0; stayed.late && attempt < 3; attempt++) {
    await hoverOn(linger);
    if (!(await shows("Stays a moment", 2500))) break;
    await away();
    stayed = await lingerStayed();
  }
  expect(stayed.seen, "a tip with a closeDelay stays when the pointer leaves");
  expect(await gone(2000), "the tip goes once its closeDelay is up");
  const lingered = await page.evaluate(() => (window.__linger?.left != null && window.__linger?.gone != null ? Math.round(window.__linger.gone - window.__linger.left) : -1));
  expect(lingered >= 350, `the tip goes once its closeDelay is up, after ${lingered}ms`);
  await hoverOn(linger);
  expect(await shows("Stays a moment", 2500), "the tip shows again");
  const lingerAt = await centerOf(linger);
  await away();
  await pause(150);
  await moveTo(lingerAt);
  await pause(600);
  expect((await tipsNow()).length === 1, "coming back to the trigger inside the closeDelay keeps the tip");
  const tipBox = await page.locator("body > [role=tooltip]").first().boundingBox({ timeout: 500 }).catch(() => null);
  if (tipBox) await page.mouse.move(tipBox.x + tipBox.width / 2, tipBox.y + tipBox.height / 2);
  await pause(700);
  expect((await tipsNow()).length === 1, "the pointer can rest on a lingering tip without closing it");
  expect(await page.evaluate(() => {
    const el = document.querySelector("body > [role=tooltip]");
    return el !== null && el.hasAttribute("data-hoverable") && getComputedStyle(el).pointerEvents === "auto";
  }), "a lingering tip takes the pointer");
  await away();
  expect(await gone(2000), "leaving the tip closes it after the closeDelay");

  // Without a closeDelay a tip goes at once and cannot be hovered, as before.
  await cold();
  await hoverOn(trigger("Instant"));
  expect(await shows("No delay", 450), "a tip with no delay shows at once");
  expect(await page.evaluate(() => {
    const el = document.querySelector("body > [role=tooltip]");
    return el !== null && !el.hasAttribute("data-hoverable") && getComputedStyle(el).pointerEvents === "none";
  }), "a tip with no closeDelay does not take the pointer");
  await away();
  expect(await gone(300), "a tip with no closeDelay goes as soon as the pointer leaves");

  /* ---- A second right-click, with the contextmenu event on the press ---- */
  // WKWebView and WebKitGTK fire contextmenu on mousedown. A cover turns each real press into that: the app hears
  // contextmenu from the pointerdown, and the release lands wherever the real pointer is. `skew` moves the
  // synthetic point away from the pointer, so the menu is not under the release: the control that proves a dismissal would show.
  const card = page.locator("#react-context-menu article");
  await card.scrollIntoViewIfNeeded();
  const menu = '[role=menu][aria-label="Message actions"]';
  const menuAt = () => page.evaluate((sel) => {
    const pop = document.querySelector(sel).parentElement;
    const r = pop.getBoundingClientRect();
    return { open: pop.matches(":popover-open"), left: Math.round(r.left), top: Math.round(r.top) };
  }, menu);
  const menuIs = (open) => until(([sel, on]) => document.querySelector(sel).parentElement.matches(":popover-open") === on, [menu, open], 8000);
  const menuNear = (x, y) => until(([sel, x, y]) => {
    const r = document.querySelector(sel).parentElement.getBoundingClientRect();
    return Math.abs(r.left + 2 - x) <= 1 && Math.abs(r.top + 2 - y) <= 5;
  }, [menu, x, y], 8000);
  const cover = (skew) => page.evaluate((skew) => {
    document.getElementById("press-cover")?.remove();
    const el = document.createElement("div");
    el.id = "press-cover";
    el.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    el.addEventListener("pointerdown", (event) => {
      document.querySelector("#react-context-menu article").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: event.clientX + skew, clientY: event.clientY + skew }));
    });
    document.body.append(el);
  }, skew);
  const first = { x: 300, y: 200 };
  const second = { x: 700, y: 260 };
  try {
    for (const button of ["right", "left"]) {
      await cover(0);
      await page.mouse.move(first.x, first.y);
      await page.mouse.down({ button });
      expect(await menuIs(true), `a ${button} press opens the menu`);
      await page.mouse.up({ button });
      await pause(250);
      expect((await menuAt()).open && await menuNear(first.x, first.y), `the menu stays open at the first point when the ${button} button is released, got ${JSON.stringify(await menuAt())}`);
      await page.mouse.move(second.x, second.y);
      await page.mouse.down({ button });
      expect(await menuNear(second.x, second.y), `a second ${button} press moves the open menu to the new point, got ${JSON.stringify(await menuAt())}`);
      await page.mouse.up({ button });
      await pause(250);
      expect((await menuAt()).open && await menuNear(second.x, second.y), `the menu stays open at the second point when the ${button} button is released, got ${JSON.stringify(await menuAt())}`);
      await page.evaluate(() => document.getElementById("press-cover")?.remove());
      await page.keyboard.press("Escape");
      expect(await menuIs(false), `Escape closes the menu after two ${button} presses`);
    }
    // The control: the menu opens away from the pointer, so the release is outside it and light dismisses it.
    await cover(400);
    await page.mouse.move(first.x, first.y);
    await page.mouse.down({ button: "left" });
    expect(await menuIs(true), "a press opens the menu away from the pointer");
    await page.mouse.up({ button: "left" });
    expect(await menuIs(false), "a release outside the menu light dismisses it, so the checks above can fail");
  } finally {
    await page.evaluate(() => document.getElementById("press-cover")?.remove());
  }

  expect(browserErrors.length === 0, `console errors: ${browserErrors.join(" | ")}`);
  return { errors, passed };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { chromium, webkit } = await import("playwright");
  const args = process.argv.slice(2);
  const base = args.find((arg) => /^https?:/.test(arg));
  const only = args.includes("--engine") ? args[args.indexOf("--engine") + 1] : null;
  if (!base || (only && !["chromium", "webkit"].includes(only))) {
    console.error("usage: node scripts/check-react-overlays.mjs http://localhost:5194/ [--engine chromium|webkit]");
    process.exit(2);
  }
  let failed = 0;
  for (const [name, engine] of Object.entries({ chromium, webkit })) {
    if (only && only !== name) continue;
    const started = performance.now();
    const browser = await engine.launch();
    try {
      // check.mjs adds this to every page it sweeps (renderWhole there).
      // Without it WebKit will not scroll a skipped content-visibility demo
      // block into view, so the tooltip hovers land outside the viewport and
      // their checks fail.
      const page = await browser.newPage();
      await page.addInitScript(() => {
        addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = ".demo-block, .doc-section { content-visibility: visible !important; }";
          document.head.append(style);
        });
      });
      const { errors, passed } = await checkReactOverlays(page, base.endsWith("/") ? base : `${base}/`);
      console.log(`${name}: ${passed} passed, ${errors.length} failed in ${((performance.now() - started) / 1000).toFixed(1)}s`);
      for (const error of errors) console.log(`  FAIL ${error}`);
      failed += errors.length;
    } finally {
      await browser.close();
    }
  }
  process.exit(failed ? 1 : 0);
}
