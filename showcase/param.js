export const readParam = (key) => new URLSearchParams(location.search).get(key);

export function writeParam(key, value) {
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  history.replaceState(null, "", url);
}
