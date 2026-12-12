export const page = "fields";

/** data-sd-seg presses the clicked option. */
export default async function checkSegmented(page, where, fail) {
  const all = page.getByRole("group", { name: "Notifications" }).getByRole("button", { name: "All", exact: true });
  await all.click();
  if ((await all.getAttribute("aria-pressed")) !== "true") fail(where, "segmented did not select");
}
