import { useEffect, useRef } from "react";
import { mountParticles } from "../js/particles.js";

export function useParticles(ref, options = true) {
  const layer = useRef(null);
  function detach() {
    layer.current?.mount.destroy();
    layer.current = null;
  }
  useEffect(() => {
    const host = options && ref.current;
    if (layer.current && layer.current.host !== host) detach();
    if (!host || layer.current?.options === options) return;
    const patch = { ...options };
    for (const name of Object.keys(layer.current?.options ?? {})) {
      if (!(name in patch)) patch[name] = undefined;
    }
    const mount = mountParticles(host, patch);
    layer.current = { host, mount, options };
  });
  useEffect(() => detach, []);
}
