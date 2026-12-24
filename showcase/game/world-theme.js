export function createColorParser() {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  return (raw, fallback) => {
    if (!raw || !pctx) return fallback;
    pctx.clearRect(0, 0, 1, 1);
    pctx.fillStyle = raw;
    pctx.fillRect(0, 0, 1, 1);
    const d = pctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  };
}

export function mixRgbArr(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function readThemePalette(canvas, parseColor) {
  const css = getComputedStyle(canvas);
  const tok = (name, fallback) => parseColor(css.getPropertyValue("--sd-" + name).trim(), fallback);
  const gameTok = (name, fbName, fb) => {
    const raw = css.getPropertyValue("--sd-game-" + name).trim();
    return raw ? parseColor(raw, fb) : tok(fbName, fb);
  };
  const tone0 = tok("tone-0", [7, 7, 8]);
  const tone1 = tok("tone-1", [14, 15, 16]);
  const tone2 = tok("tone-2", [19, 20, 22]);
  const tone3 = tok("tone-3", [25, 26, 29]);
  const fg = tok("fg", [250, 250, 250]);
  const fgMuted = tok("fg-muted", [184, 184, 184]);
  const fgSubtle = tok("fg-subtle", [130, 130, 136]);
  const lineStrong = tok("line-strong", [51, 51, 51]);
  const isLight = (tone0[0] + tone0[1] + tone0[2]) / 3 > 128;

  const accent = tok("accent", [0, 212, 255]);
  const success = tok("success", [0, 255, 136]);
  const danger = tok("danger", [255, 71, 117]);
  const warning = tok("warning", [255, 106, 0]);
  const pending = tok("pending", [255, 184, 0]);
  const extra = tok("extra", [157, 115, 255]);

  return {
    isLight,
    tone0,
    tone1,
    tone2,
    tone3,
    fg,
    fgMuted,
    fgSubtle,
    lineStrong,
    accent,
    success,
    danger,
    warning,
    pending,
    extra,
    shadow: isLight ? [15, 15, 20] : [0, 0, 0],
    fog: isLight ? tone1 : tone0,
    floorBase: isLight ? tone2 : mixRgbArr(tone1, tone2, 0.72),
    floorLight: isLight ? tone3 : mixRgbArr(tone2, fgSubtle, 0.22),
    floorDark: isLight ? mixRgbArr(tone0, tone3, 0.4) : mixRgbArr(tone0, tone1, 0.5),
    stone: isLight ? mixRgbArr(tone0, fgSubtle, 0.16) : mixRgbArr(tone2, fgSubtle, 0.24),
    stoneShade: isLight ? mixRgbArr(tone0, fgMuted, 0.18) : mixRgbArr(tone0, tone1, 0.7),
    rim: isLight ? mixRgbArr(fg, fgMuted, 0.35) : mixRgbArr(fgMuted, fg, 0.34),
    bossBody: isLight ? mixRgbArr(fgSubtle, fgMuted, 0.25) : mixRgbArr(tone3, fgMuted, 0.3),
    bossShade: isLight ? fgSubtle : mixRgbArr(tone0, tone2, 0.72),
    bossTrim: isLight ? fgMuted : mixRgbArr(tone3, fgMuted, 0.58),
    addBody: isLight ? fgSubtle : mixRgbArr(tone3, fgMuted, 0.24),
    playerBody: isLight ? fg : mixRgbArr(fgMuted, fg, 0.5),
    unitBody: isLight ? fgMuted : mixRgbArr(tone3, fgMuted, 0.36),
    unitShade: isLight ? fgSubtle : mixRgbArr(tone1, tone2, 0.65),
    varMap: {
      "var(--sd-accent)": accent,
      "var(--sd-success)": success,
      "var(--sd-danger)": danger,
      "var(--sd-warning)": warning,
      "var(--sd-pending)": pending,
      "var(--sd-extra)": extra,
    },
    schools: {
      physical: gameTok("physical", "fg", fg),
      fire: gameTok("fire", "warning", warning),
      frost: gameTok("frost", "accent", accent),
      nature: gameTok("nature", "success", success),
      shadow: gameTok("shadow", "extra", extra),
      holy: gameTok("holy", "pending", pending),
      blood: gameTok("blood", "danger", danger),
    },
  };
}
