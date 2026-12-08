/**
 * The elements that carry a mounted decor. `mountDecor()` adds a host and
 * `destroy()` removes it; pointer prediction reads the set to treat a decorated
 * row as a target, whichever way it was mounted, without a selector.
 */
export const decorHosts = new WeakSet();
