export const page = "timeline";

/**
 * sd-scrub: chapters, flags, the played shade and the head all sit on one 0 to 1
 * scale and follow --progress, flag shapes differ by tone, the track keeps its
 * height, and a keyboard-focused track shows a ring.
 */
export default async function checkScrubTrack(page, where, fail) {
  const got = await page.evaluate(async () => {
    const track = document.getElementById("demo-scrub");
    track.scrollIntoView();
    const close = (a, b) => Math.abs(a - b) <= 1.5;
    const box = track.getBoundingClientRect();
    const num = (el, name) => Number(el.style.getPropertyValue(name));
    const progress = num(track, "--progress");
    const pseudo = (name) => getComputedStyle(track, name);

    const chapters = [...track.querySelectorAll(".sd-scrub-chapter")];
    const chaptersPlaced = chapters.every((chapter) => {
      const r = chapter.getBoundingClientRect();
      const from = num(chapter, "--from");
      const to = num(chapter, "--to");
      return close(r.left - box.left, from * box.width) && close(r.width, (to - from) * box.width - 2) && r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
    });

    const flags = [...track.querySelectorAll(".sd-scrub-flag")];
    const flagsPlaced = flags.every((flag) => {
      const r = flag.getBoundingClientRect();
      return close(r.left + r.width / 2 - box.left, num(flag, "--at") * box.width);
    });
    const tallest = (tone) => flags.find((f) => f.dataset.tone === tone).getBoundingClientRect();
    const [danger, pending, success] = ["danger", "pending", "success"].map(tallest);
    const mid = box.top + box.height / 2;

    const played = pseudo("::before");
    const head = pseudo("::after");
    const before = { played: parseFloat(played.width), head: parseFloat(head.left) };

    track.style.setProperty("--progress", "0.5");
    const moved = { played: parseFloat(pseudo("::before").width), head: parseFloat(pseudo("::after").left) };
    track.style.setProperty("--progress", String(progress));

    return {
      chaptersPlaced,
      chaptersCount: chapters.length === 6,
      oneCurrentChapter: track.querySelectorAll('.sd-scrub-chapter[aria-current="true"]').length === 1,
      flagsPlaced,
      flagShapes: danger.height > pending.height + 4 && danger.height > success.height + 4 && pending.top >= mid - 1 && success.bottom <= mid + 1,
      flagToneColors: new Set(flags.map((f) => getComputedStyle(f).backgroundColor)).size === 3,
      playedShade: close(before.played, progress * box.width),
      headAtProgress: close(before.head, progress * box.width),
      followsProgress: close(moved.played, 0.5 * box.width) && close(moved.head, 0.5 * box.width),
      trackHeight: box.height >= 28,
      isSlider: track.getAttribute("role") === "slider" && track.getAttribute("aria-valuenow") !== null && track.getAttribute("aria-valuetext") !== null,
      noPageOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} scrub track`, key);

  const track = page.locator("#demo-scrub");
  await page.keyboard.press("Shift");
  await track.focus();
  const ring = await track.evaluate((el) => ({ visible: el.matches(":focus-visible"), style: getComputedStyle(el).outlineStyle, width: parseFloat(getComputedStyle(el).outlineWidth) }));
  if (!ring.visible) fail(`${where} scrub track`, "the focused track does not match :focus-visible after a key press");
  else if (ring.style !== "solid" || ring.width < 1) fail(`${where} scrub track`, `the focus ring is ${ring.width}px ${ring.style}`);
  await track.evaluate((el) => el.blur());
}
