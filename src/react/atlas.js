import { createElement as h, useImperativeHandle, useLayoutEffect, useReducer, useRef } from "react";
import { mountAtlas } from "../js/atlas.js";
import { cx } from "./util.js";

function useAtlasEvent(ref, name, callback, field) {
  const latest = useRef(callback);
  const enabled = !!callback;
  useLayoutEffect(() => { latest.current = callback; }, [callback]);
  useLayoutEffect(() => {
    if (!enabled) return;
    const root = ref.current;
    const event = "sd:atlas-" + name;
    const listener = ({ detail }) => latest.current(field ? detail[field] : detail);
    root.addEventListener(event, listener);
    return () => root.removeEventListener(event, listener);
  }, [ref, name, enabled, field]);
}

export function Atlas({ ref: handle, spec, view, views, label, preset, chartTheme, onSelect, onView, onViewMode, onFilter, className, ...props }) {
  const ref = useRef(null);
  const controller = useRef(null);
  const offered = views?.length ? views.join(",") : undefined;
  const activePreset = preset == null ? undefined : (spec.presets?.find(p => p.id === preset) ?? spec.presets?.[0])?.id;
  const [, reconcile] = useReducer(n => n + 1, 0);
  function controlled(value, callback, field) {
    if (value == null) return callback;
    return next => {
      if (controller.current?.syncing) return;
      callback?.(next);
      if ((field ? next[field] : next) !== value) reconcile();
    };
  }
  useAtlasEvent(ref, "select", onSelect, "selection");
  useAtlasEvent(ref, "view", onView);
  useAtlasEvent(ref, "viewmode", controlled(view, onViewMode), "view");
  useAtlasEvent(ref, "filter", controlled(activePreset, onFilter, "preset"));
  useLayoutEffect(() => {
    const atlas = mountAtlas(ref.current, spec, { view, views: offered?.split(","), label, preset });
    controller.current = { atlas, spec, syncing: false };
    return () => {
      atlas.destroy();
      controller.current = null;
    };
  }, [offered]);
  useImperativeHandle(handle, () => controller.current.atlas, [offered]);
  useLayoutEffect(() => {
    const mounted = controller.current;
    if (mounted && spec !== mounted.spec) {
      mounted.atlas.update(spec);
      mounted.spec = spec;
    }
  }, [spec]);
  useLayoutEffect(() => {
    controller.current.atlas.setLabel(label);
  }, [label]);
  useLayoutEffect(() => {
    const mounted = controller.current;
    if (!mounted || (view == null && activePreset == null)) return;
    const state = mounted.atlas.getState();
    mounted.syncing = true;
    try {
      if (view != null && state.view !== view) mounted.atlas.setView(view);
      if (activePreset != null && state.preset !== activePreset) mounted.atlas.applyPreset(activePreset);
    } finally {
      mounted.syncing = false;
    }
  });
  return h("div", { ...props, ref, className: cx("sd-atlas", className), "data-chart-theme": chartTheme });
}
