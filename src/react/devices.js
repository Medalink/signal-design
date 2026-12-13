import { createElement as h } from "react";
import { cx } from "./util.js";

function frame(kind, { orientation, aspectRatio, children, className, style, ...props }, bar) {
  return h(
    "div",
    {
      className: cx("sd-device", `sd-device-${kind}`, className),
      "data-orientation": orientation,
      style: aspectRatio == null ? style : { ...style, "--sd-device-ratio": aspectRatio },
      ...props,
    },
    bar,
    h("div", { className: "sd-device-screen" }, children),
  );
}

export function DevicePhone({ camera = true, ...props }) {
  return frame("phone", { "data-camera": camera ? undefined : "off", ...props });
}

export function DeviceTablet(props) {
  return frame("tablet", props);
}

export function DeviceLaptop(props) {
  return frame("laptop", props);
}

export function DeviceBrowser({ address, ...props }) {
  const bar = h("div", { className: "sd-device-bar", "aria-hidden": true }, address && h("span", null, address));
  return frame("browser", props, bar);
}

export function DeviceSpread({ className, ...props }) {
  return h("div", { className: cx("sd-device-spread", className), ...props });
}
