import { amount, clamp, contextCounts, count, expertName, piece, strongLayer } from "./format.js";

const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const entrance = -3.15;
const exit = 3.45;
function layerX(i, n, selected) {
  if (n === 1) return 0;
  const focus = (selected / (n - 1) - .5) * 4.18;
  if (i === selected) return focus;
  const end = i < selected ? 0 : n - 1;
  const direction = Math.sign(end - selected);
  const gap = Math.min(.39, .06 * Math.abs(end - selected) + .08);
  return mix(focus + direction * gap, direction * 2.16, (i - selected) / (end - selected));
}

function palette(canvas) {
  const css = getComputedStyle(canvas);
  const forced = matchMedia("(forced-colors: active)").matches;
  const paint = (name, system = "CanvasText") => forced ? system : css.getPropertyValue("--sd-" + name).trim();
  return {
    fg: paint("fg"), muted: paint("fg-muted"), secondary: paint("fg-faint"),
    accent: paint("accent", "LinkText"), success: paint("success", "LinkText"), danger: paint("danger", "VisitedText"),
    back: paint("canvas", "Canvas"), side: paint("tone-1", "Canvas"),
    edge: paint("line-control"),
    font: css.fontFamily, dataFont: css.getPropertyValue("--sd-font-data").trim() || css.fontFamily,
  };
}

function camera(w, h, angle, elevation, zoom, expansion) {
  const portrait = (1 - expansion) * clamp((1.74 - w / h) / .69, 0, 1);
  const yaw = Math.min(1.51, angle + .095 * portrait);
  const pitch = Math.min(1.25, elevation + .21 * portrait);
  const ca = Math.cos(yaw), sa = Math.sin(yaw), ce = Math.cos(pitch), se = Math.sin(pitch);
  const lens = 20;
  const project = (x, y, z) => {
    const depth = z * ca - x * sa;
    const k = lens / (lens - depth * ce - y * se);
    return [(x * ca + z * sa) * k, (depth * se - y * ce) * k];
  };
  const bounds = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) {
        bounds.push(project(a * mix(a > 0 ? 3.48 : 3.18, 3.31, expansion), b * mix(.03, .42, expansion), c * mix(.03, .36, expansion)));
        bounds.push(project(a * mix(2.18, 2.48, expansion), b * mix(.769, .84, expansion), c * mix(.72, .78, expansion)));
        bounds.push(project(a * mix(1.56, 1.26, expansion), b * mix(.90, 1.17, expansion), c * mix(.86, .29, expansion)));
      }
    }
  }
  const xs = bounds.map(p => p[0]), ys = bounds.map(p => p[1]);
  const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  const inset = Math.min(42, w * .045);
  const scale = Math.min((w - 2 * inset) / (r - l), (h - Math.min(74, h * .19)) / (b - t)) * zoom;
  const at = (x, y = 0, z = 0) => {
    const p = project(x, y, z);
    return [w * .5 + scale * (p[0] - (l + r) / 2), h * .5 + scale * (p[1] - (t + b) / 2)];
  };
  return { at, scale, ca, sa, ce, se };
}

function drawing(ctx, w, h, cam, colors, state, expansion) {
  const { scale, sa } = cam;
  let spread = 1;
  const at = (x, y, z) => cam.at(x * spread, y, z);
  const { fg, muted, accent, secondary, back, font } = colors;
  const { run, token, layer, rank, labels, fibers } = state;
  const { model } = run;
  const { nLayer, columns } = model;
  const rows = model.rows;
  const locationOf = (id) => [(id % columns + .5) / columns, (Math.floor(id / columns) + .5) / rows];
  const small = w < 565;
  const unit = clamp(scale / 148, .45, 1.65);
  const hits = [], paths = [], crossings = [], captions = [];

  function line(points, ink, alpha = 1, width = 1, fill = false) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.globalAlpha = alpha;
    if (fill) {
      ctx.fillStyle = ink;
      ctx.fill();
    } else {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function mark([x, y], ink, alpha, size) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }

  function node(p, ink, strength) {
    const d = Math.max(.8, unit * strength);
    mark(p, back, 1, d * 2.6 + 1);
    mark(p, ink, 1, d * 2.2);
  }

  function flight(points, ink, alpha, thickness, interval) {
    if (!fibers) return;
    line(points, ink, alpha, thickness);
    if (interval) paths.push({ points, interval });
  }

  function curve(start, end, ink, alpha, width, interval, bend = 0) {
    const points = [start];
    for (let k = 1; k <= 24; k++) {
      const u = k / 24;
      points.push([mix(start[0], end[0], u), mix(start[1], end[1], u * u * (3 - 2 * u)) + bend * 4 * u * (1 - u)]);
    }
    flight(points, ink, alpha, width, interval);
  }

  function grid() {
    const pitch = Math.max(.18, 16 / scale);
    const reach = Math.min(50, Math.ceil(4.8 / pitch));
    ctx.fillStyle = colors.edge;
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        const x = i * pitch, z = j * pitch;
        const strength = 1 - (x / 4.7) ** 2 - (z / 3.3) ** 2;
        if (strength <= 0) continue;
        const [a, b] = at(x, -1.04, z);
        if (a < 0 || a > w || b < 0 || b > h) continue;
        const d = i % 4 || j % 4 ? 1 : 1.6;
        ctx.globalAlpha = .68 * strength;
        ctx.fillRect(Math.round(a), Math.round(b), d, d);
      }
    }
  }

  function caption(where, text, direction, ink = muted, offset = 0, priority = false) {
    if (!labels || (small && !priority) || (expansion > 0 && expansion < .93)) return;
    captions.push({ where, text, direction, ink, offset });
  }

  function annotations() {
    ctx.font = `500 14px ${font}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const boxes = [];
    for (const { where, text, direction, ink, offset } of captions) {
      const width = ctx.measureText(text).width + 12;
      const cx = clamp(where[0] + offset, width / 2 + 4, w - width / 2 - 4);
      let y = clamp(where[1] + direction * (small ? 25 : 37), 14, h - 14);
      if (where[0] < 0 || where[0] > w || where[1] < -4 || where[1] > h + 4) continue;
      const overlaps = () => boxes.some((b) => Math.abs(b.y - y) < 24 && Math.abs(b.cx - cx) < (width + b.width) / 2 + 4);
      if (overlaps()) y = clamp(y + direction * 26, 14, h - 14);
      if (overlaps()) continue;
      boxes.push({ cx, y, width });
      const end = [cx, y - direction * 10];
      line([where, [where[0], mix(where[1], end[1], .48)], end], ink, .63, .8);
      mark(where, ink, 1, 3);
      ctx.globalAlpha = .9;
      ctx.fillStyle = back;
      ctx.fillRect(cx - width / 2, y - 10, width, 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink;
      ctx.fillText(text, cx, y);
    }
  }

  function plate(x, y, z, depth, height, ink, strength, cols = 0, rows = cols, selected = false) {
    const p = (a, b, t = 0) => at(x + t, y + height * (.5 - b), z + depth * (a - .5));
    const tl = p(0, 0), tr = p(1, 0), br = p(1, 1), bl = p(0, 1);
    const face = [tl, tr, br, bl, tl];
    line(face, back, selected ? .48 : .12, 0, true);
    line(face, ink, selected ? .10 : .024 * strength, 0, true);
    line(face, ink, .53 * strength, selected ? 1.6 : .77);
    line([bl, tl, tr], ink, .83 * strength, selected ? 2 : 1);
    const aa = p(0,0,.037), ab = p(1,0,.037), bb = p(1,1,.037);
    line([tl, aa, ab, tr], ink, .43 * strength, 0, true);
    line([tr, ab, bb, br], ink, .21 * strength, 0, true);
    line([aa, ab, bb, br], ink, .64 * strength, .7);
    if (cols) {
      const size = clamp(unit * (selected ? 2.2 : 1.4), .6, 2.6);
      ctx.fillStyle = ink;
      ctx.globalAlpha = strength * (selected ? .68 : .44);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const u = (c + .5) / cols, v = (r + .5) / rows;
          const [a, b] = p(u, v);
          ctx.fillRect(a - size / 2, b - size / 2, size, size);
        }
      }
    }
    return p;
  }

  function panelColor(i) {
    return token && strongLayer(run, token.layers[i]) ? fg : secondary;
  }

  const { edge, side } = colors;
  const picked = state.hover?.rank ?? rank;
  const expertLabel = (e) => `${expertName(e.id)} · ${amount(e)}`;
  const fill = (points, color, alpha = 1) => line(points, color, alpha, 0, true);
  const faceAt = (x, height, depth) => (u, v, t = 0) => at(x + t, (.5 - v) * height, (u - .5) * depth);
  const quad = (p, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => [p(u0,v0), p(u1,v0), p(u1,v1), p(u0,v1)];
  const rim = (p, ink, alpha, width) => line([...quad(p), p(0,0)], ink, alpha, width);
  function cells(p, nx, ny, ink, alpha, gap, active) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let c = 0; c < nx; c++) {
      for (let r = 0; r < ny; r++) {
        if (active && (active.has(c + r * nx) || (model.nExpert && c + r * nx >= model.nExpert))) continue;
        const u = c / nx, v = r / ny;
        const dx = gap / nx, dy = gap / ny;
        const a = u + dx, b = v + dy, s = u + 1 / nx - dx, t = v + 1 / ny - dy;
        ctx.moveTo(...p(a,b));
        ctx.lineTo(...p(s,b));
        ctx.lineTo(...p(s,t));
        ctx.lineTo(...p(a,t));
        ctx.closePath();
      }
    }
    ctx.fill();
  }
  function contact(p, e, j) {
    const hot = picked === j;
    const [u,v] = locationOf(e.id);
    const c = hot ? fg : picked == null ? accent : edge;
    const dx = .46 / columns, dy = .46 / rows;
    const z = -.035;
    const a = p(u-dx,v-dy), b = p(u+dx,v-dy), d = p(u+dx,v+dy);
    const l = p(u-dx,v-dy,z), r = p(u+dx,v-dy,z), low = p(u+dx,v+dy,z);
    fill([a,b,d,low,r,l], c);
    fill([r,b,d,low], back, .30);
    const foot = p(u-dx,v+dy,z);
    fill([l,r,low,foot], c);
    line([l,r,low], fg, hot ? 1 : picked == null ? .72 : .18, .8);
    hits.push({ rank: j, center: p(u,v,z), corners: [l,a,b,d,low,foot] });
  }
  function fin(p, ink, depth, light, detail) {
    const t = p(0,0), f = p(1,0), b = p(1,1), u = p(0,0,depth), v = p(1,0,depth), w = p(1,1,depth);
    fill([t,u,v,w,b,f], side);
    fill([t,u,v,f], ink, .21 + light * .32);
    fill([f,v,w,b], ink, .12 + light * .13);
    line([t,u,v,w,b], ink, .52 * light + .23, .76);
    line([t,f,b], ink, .28 + .43 * light, .83);
    if (detail) {
      ctx.beginPath();
      for (let n = 1; n < columns; n++) {
        ctx.moveTo(...p(n/columns,0));
        ctx.lineTo(...p(n/columns,0,depth));
      }
      for (let n = 1; n < rows; n++) {
        ctx.moveTo(...p(1,n/rows));
        ctx.lineTo(...p(1,n/rows,depth));
      }
      ctx.strokeStyle = back;
      ctx.globalAlpha = .78;
      ctx.lineWidth = .77;
      ctx.stroke();
    }
  }

  function lattice(p, experts) {
    fill(quad(p), side, .56);
    fill(quad(p), accent, .115);
    fin(p, accent, .055, 1, true);
    cells(p, columns, rows, muted, .27, .32, new Set(experts.map(e => e.id)));
    rim(p, accent, .92, 1.35);
  }

  function backbone() {
    const xAt = (i) => layerX(i, nLayer, layer);
    const focus = xAt(layer);
    const slice = token?.layers[layer];
    const tokenIn = at(entrance), tokenOut = at(exit);
    const tint = state.hover?.layer;
    const thickness = .039;
    const size = clamp(scale / 131, .59, 1.7);
    const faces = Array.from({ length: nLayer }, (_, i) => {
      const selected = i === layer;
      const p = faceAt(xAt(i), selected ? 1.72 : 1.45, selected ? 1.65 : 1.4);
      const corners = quad(p);
      hits.push({ layer: i, corners });
      if (token && fibers && state.playing && !state.reduce) {
        const { experts } = token.layers[i];
        const progress = (xAt(i) - entrance) / (exit - entrance);
        const contacts = experts.flatMap(({ id }, j) => !selected || picked == null || j === picked ? [p(...locationOf(id))] : []);
        crossings.push({ progress, corners, contacts });
      }
      return p;
    });
    function bank(i) {
      const p = faces[i];
      const row = token?.layers[i];
      const alt = row && strongLayer(run, row);
      const ink = panelColor(i);
      const end = i === layer + 1 || i === 0;
      const light = row?.missing ? .16 : alt ? .96 : .43;
      const depth = thickness * (alt ? 1.27 : .88);
      fill(quad(p), back, .24);
      const dot = clamp(size * 1.56, .94, 3.2);
      const step = scale < 73 ? 2 : 1;
      for (let r = 0; !row?.missing && r < rows; r += step) {
        ctx.fillStyle = r < 3 ? fg : r < 12 ? ink : muted;
        ctx.globalAlpha = end ? .71 : alt ? .49 : .41;
        const side = dot * (r < 4 ? 1.16 : r < 12 ? 1 : .85);
        ctx.beginPath();
        for (let c = 0; c < columns; c += step) {
          if (model.nExpert && r * columns + c >= model.nExpert) continue;
          const [x,y] = p((c + .5) / columns, (r + .5) / rows);
          ctx.rect(Math.round(x * 2) / 2 - side / 2, Math.round(y * 2) / 2 - side / 2, side, side);
        }
        ctx.fill();
      }
      fin(p, ink, depth, light, scale > 84);
      if (end) rim(p, ink, .9, .9);
    }
    const input = faceAt(-2.66, .86, .72);
    const output = faceAt(2.82, .86, .72);
    function gate(p) {
      fill(quad(p), side);
      fin(p, muted, .037, .92, true);
      cells(p, 12, 12, muted, .63, .23);
      rim(p, muted, .92, .8);
    }
    gate(output);
    for (let i = nLayer - 1; i >= 0; i--) if (i !== layer) bank(i);
    gate(input);
    if (tint != null && tint !== layer) {
      fill(quad(faces[tint]), accent, .14);
      rim(faces[tint], accent, 1, 1.45);
    }

    const selected = faces[layer];
    if (slice?.missing) rim(selected, muted, .95, 1.4);
    else lattice(selected, slice?.experts ?? []);

    for (let i = nLayer - 1; token && i >= 0; i--) {
      if (i === layer) continue;
      const p = faces[i];
      const { experts } = token.layers[i];
      const anchor = xAt(i);
      for (const [j, e] of experts.entries()) {
        const [u, v] = locationOf(e.id);
        const hit = p(u,v);
        const weight = e.weight ?? 0;
        const strength = .10 + .42 * weight;
        const y = (.5 - v) * .36, z = (u - .5) * .25;
        const a = at(anchor - .09, y, z), b = at(anchor + .09, y, z);
        flight([a, hit, b], fg, strength, .48 + size * .25);
        mark(hit, back, .94, Math.max(2, 4.6 * size));
        mark(hit, j < 2 ? muted : fg, Math.min(1, .61 + weight), Math.max(1.5, (1.45 + 6 * weight) * size));
      }
    }

    if (labels && w > 585 && h > 260) {
      ctx.font = `400 12px ${colors.dataFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      let last = -Infinity;
      for (let i = 0; i < nLayer; i++) {
        if (i === layer) continue;
        const p = faces[i];
        const [a,b] = p(1,1);
        const major = i === 0 || i === nLayer - 1 || (i + 1) % 8 === 0;
        line([[a,b+5],[a,b+(major ? 12 : 8)]], major ? muted : edge, .76, 1);
        if (major && a - last > 35 && b < h - 30) {
          ctx.fillStyle = muted;
          ctx.globalAlpha = 1;
          ctx.fillText(i + 1, a, b + 16);
          last = a;
        }
      }
    }
    if (!token) {
      const kind = layer < model.dense ? "Dense" : model.nExpert ? count(model.nExpert) + " experts" : "";
      caption(selected(0,0), ["L" + (layer + 1), kind].filter(Boolean).join(" · "), -1, accent, 0, true);
      caption(input(0,0), "Embedding", -1, muted, -13);
      caption(output(1,1), "Token scores", 1, muted, 16);
      return;
    }
    const progress = (x) => (x - entrance) / (exit - entrance);
    const hub = .41;
    const split = at(focus - hub), join = at(focus + hub);
    if (fibers) {
      const streams = Array.from({ length: model.streams ?? 1 }, (_, j) => {
        const lane = (j + .5) / (model.streams ?? 1) - .5;
        return Array.from({ length: 145 }, (_, k) => {
          const x = mix(entrance, exit, k / 144);
          const end = x < 0 ? -2.66 : 2.82;
          const flare = Math.max(0, 1 - Math.abs(x - end) / .52);
          const taper = clamp(Math.min((x - entrance) / .49, (exit - x) / .63), 0, 1);
          const height = .165 + .024 * Math.sin(4 * x + token.step * .22) + .44 * flare ** 2;
          return at(x, taper * height * lane, .05 * taper * (1 - 4 * lane * lane));
        });
      });
      for (const path of streams) line(path, back, .93, Math.max(2, size * 4.5));
      for (const path of streams) flight(path, accent, picked == null ? 1 : .63, Math.max(.93, 1.32 * size), [0,1]);
      const branches = slice.experts.map(({ id, weight }, j) => {
        const center = selected(...locationOf(id), -.035);
        const points = Array.from({ length: 49 }, (_, k) => {
          const t = Math.abs(k - 24) / 24;
          const end = k < 24 ? split : join;
          return [mix(center[0], end[0], t), mix(center[1], end[1], t * t * (3 - 2 * t))];
        });
        return { points, weight, hot: picked === j, active: picked == null || j === picked };
      });
      for (const { points, active } of branches) if (active) line(points, back, .81, Math.max(1.8, size * 3.9));
      for (const { points, weight, hot, active } of branches) {
        const range = [progress(focus - hub), progress(focus + hub)];
        flight(points, hot ? fg : accent, hot ? 1 : active ? .99 : .16, Math.max(.83, (hot ? 2.6 : .7 + (weight ?? 0) * 5) * size), active && range);
      }
      if (branches.length) {
        node(split, fg, 2.7);
        node(join, fg, 2.7);
      }
    }
    slice.experts.forEach((e, j) => contact(selected, e, j));
    for (const [where, ink] of [[tokenIn, fg], [tokenOut, accent]]) {
      const side = clamp(10 * size, 8, 14);
      mark(where, back, 1, side + 4);
      mark(where, ink, 1, side);
    }
    const focusName = slice.experts[picked] ? expertLabel(slice.experts[picked]) : slice.dense ? "Dense" : slice.kind;
    caption(selected(0,0), `L${layer + 1} · ${focusName}`, -1, accent, 0, true);
    if (run.windows) {
      caption(tokenIn, token.text, 1, fg, 0, true);
      caption(tokenOut, "Routes", -1, accent, 0, true);
      return;
    }
    caption(tokenIn, small ? state.input : `Input · ${state.input}`, 1, fg, 0, true);
    caption(tokenOut, small ? piece(token.text) : `Next · ${piece(token.text)}`, -1, accent, 0, true);
    caption(input(0,0), "Embedding", -1, muted, -13);
    caption(output(1,1), "Token scores", 1, muted, 16);
  }

  function block(x, y, z, length, height, depth, ink, intensity, divisions = 7, rank) {
    const far = x + Math.sign(sa) * length / 2;
    const near = x - Math.sign(sa) * length / 2;
    const section = (u, v) => (t) => at(mix(far, near, t), y + height * (.5 - v), z + depth * (u - .5));
    const farTop = section(0, 0), farSide = section(1, 0), farBottom = section(1, 1);
    const outer = [farTop(0), farSide(0), farBottom(0), farBottom(1), farSide(1), farTop(1), farTop(0)];
    fill(outer, side);
    fill([farTop(1), farTop(0), farSide(0), farSide(1)], ink, .37 * intensity);
    fill([farSide(0), farBottom(0), farBottom(1), farSide(1)], ink, .13 * intensity);
    line(outer, ink, .86 * intensity, 1);
    line([farTop(1), farTop(0), farSide(0)], fg, .64 * intensity, .85);
    for (let c = 1; c < divisions; c++) {
      const f = c / divisions;
      line([farTop(f), farSide(f), farBottom(f)], back, .76, .85);
      line([section(f, 0)(0), section(f, 0)(1)], back, .76, .85);
      line([section(1, f)(0), section(1, f)(1)], back, .76, .85);
    }
    const face = (u, v) => section(u, v)(1);
    fill(quad(face), side, .87);
    cells(face, divisions, divisions, ink, intensity * .77, .17);
    rim(face, ink, intensity * .9, 1);
    if (rank != null) {
      hits.push({ rank, center: at(x, y, z), corners: [face(0,0), farTop(0), farSide(0), farBottom(0), face(1,1), face(0,1)] });
    }
    return face;
  }

  function stackX(i) {
    const before = i < layer;
    const n = before ? layer : nLayer - layer - 1;
    const span = Math.min(.87, .049 * n);
    return before ? -2.43 - span + i * span / n : 2.43 + (i - layer - 1) * span / n;
  }

  function unfold() {
    const travel = 1 - (1 - Math.min(1, expansion / .84)) ** 3;
    const x = layerX(layer, nLayer, layer);
    for (let i = nLayer - 1; i >= 0; i--) {
      if (i === layer) continue;
      const tx = mix(layerX(i, nLayer, layer), stackX(i), travel);
      const cells = Math.round(mix(columns, 8, travel));
      plate(tx, 0, 0, mix(1.54, .7, travel), mix(1.54, .82, travel), panelColor(i), .74, cells, cells);
    }
    if (expansion < .32) {
      plate(mix(x, 0, travel), 0, 0, mix(1.54, 1.05, travel), 1.56, accent, 1, columns, 16, true);
      return;
    }
    const t = (expansion - .32) / .68;
    spread = t * t * (3 - 2 * t);
    cutaway(false);
    hits.length = 0;
  }

  function cutaway(drawStacks = true) {
    const here = token.layers[layer];
    const routed = here.experts.length > 0;
    if (here.missing || (!routed && !here.dense)) {
      const panel = plate(0, 0, 0, 1.32, 1.72, muted, .54);
      caption(panel(.5, 0), "Layer " + (layer + 1), -1, fg, 0, true);
      caption(panel(.5, 1), here.missing ? here.kind : "No routes saved", 1, muted, 0, true);
      return;
    }
    const left = -2.43, right = 2.43;
    function stack(n, direction) {
      if (!n || !drawStacks) return;
      const begin = direction < 0 ? layer - n : layer + 1;
      for (let i = n - 1; i >= 0; i--) {
        const x = stackX(begin + i);
        plate(x, 0, 0, .7, .82, panelColor(begin + i), .74, 8, 8);
      }
      const end = begin + n;
      caption(at((stackX(begin) + stackX(end - 1)) / 2, .41, -.1), n === 1 ? `L${end}` : `L${begin + 1}–${end}`, -1);
    }
    stack(nLayer - layer - 1, 1);
    if (here.experts.length > 12 || run.windows) {
      stack(layer, -1);
      const panel = faceAt(0, 1.84, 1.73);
      lattice(panel, here.experts);
      here.experts.forEach((e, j) => contact(panel, e, j));
      caption(panel(.5, 0), here.experts[picked] ? expertLabel(here.experts[picked]) : here.experts.length + " experts", -1, accent, 0, true);
      caption(panel(.5, 1), here.kind, 1, muted, 0, true);
      return;
    }
    const merge = plate(1.92, 0, 0, .95, 1.44, fg, .91, 12, 16);
    caption(merge(1, 1), "Merge", 1, muted, 0, true);
    const router = routed ? faceAt(-.02, 1.60, 1.05) : plate(-.02, 0, 0, 1.05, 1.60, fg, .84, columns, rows);
    if (routed) {
      lattice(router, here.experts);
      caption(router(0, 0), "Router", -1, accent, -8, true);
    }
    const project = plate(-.78, 0, 0, .85, 1.32, fg, .95, 14, 18);
    const attention = plate(-1.51, 0, 0, .96, 1.55, panelColor(layer), .93, 16, 20);
    caption(attention(0, 0), here.kind, -1, fg, -10, true);
    caption(project(1, 1), "Projection", 1);
    const lanes = model.streams ?? 1;
    for (let i = 0; i < lanes; i++) {
      block(-2.04, (i - (lanes - 1) / 2) * 1.28 / lanes, 0, .15, .88 / lanes, .48, panelColor(layer), .92, 5);
    }
    stack(layer, -1);
    for (let j = 0; j < 36; j++) {
      const u = (j + .5) / 36, v = ((j * 7) % 36 + .5) / 36;
      const a = at(left, (.5 - u) * .72, (v - .5) * .6);
      const b = at(-2.04, (.5 - u) * 1.28, (v - .5) * .48);
      const c = attention(v, u);
      const d = project(v, u);
      const e = router(v, u);
      flight([a, b, c, d, e], accent, .34 + (j % 3) * .09, .7, j % 6 === 1 && [0,.41]);
      flight([merge(v, u), at(right, (.5 - u) * .72, (v - .5) * .6)], accent, .4, .7, j % 8 === 1 && [.84,1]);
      if (j % 5 === 1) {
        node(c, fg, 1);
        node(d, fg, 1);
      }
    }
    if (!routed) {
      block(1, 0, 0, .72, 1.3, .9, fg, .95, 16);
      for (let i = 0; i < 30; i++) {
        const u = (i + .5) / 30;
        const v = ((i * 7) % 30 + .5) / 30;
        flight([router(v, u), at(.64, (.5 - u) * 1.3, (v - .5) * .9), at(1.36, (.5 - u) * 1.3, (v - .5) * .9), merge(v, u)], accent, .58, .75, i % 4 === 1 && [.41,.84]);
      }
      caption(at(1, .65, -.45), "Dense FFN", -1, fg, 0, true);
      return;
    }
    const title = here.experts[picked] ? expertLabel(here.experts[picked]) : `${here.experts.length} experts`;
    caption(at(.98, .98, -.19), title, -1, picked == null ? accent : fg, 0, true);
    const sockets = [];
    here.experts.forEach(({ id, weight }, j) => {
      const x = .66 + (j % 2) * .63;
      const spacing = Math.min(.445, 1.78 / Math.ceil(here.experts.length / 2));
      const y = .11 + ((Math.ceil(here.experts.length / 2) - 1) / 2 - Math.floor(j / 2)) * spacing;
      const [u,v] = locationOf(id);
      const p = router(u, v);
      const hot = picked === j;
      const intensity = hot || picked == null ? 1 : .24;
      const ink = hot ? fg : accent;
      for (let i = -3; i <= 3; i++) {
        const side = at(x - .17, y + i * .035, i * .05);
        const exit = at(x + .17, y + i * .035, i * .05);
        curve(p, side, ink, intensity * (i ? .32 : .99), i ? .66 : .72 + (weight ?? 0) * 3, i === 0 && intensity === 1 && [.41,.62]);
        curve(exit, merge(.48 + i * .1, .14 + j * .8 / here.experts.length), ink, intensity * (i ? .29 : .9), i ? .66 : 1, i === 0 && intensity === 1 && [.62,.84]);
      }
      sockets.push({ x, y, ink, intensity, j });
    });
    here.experts.forEach((e, j) => contact(router, e, j));
    for (const { x, y, ink, intensity, j } of sockets.toReversed()) {
      block(x, y, 0, .34, .265, .37, ink, intensity, 6, j);
    }
    if (!model.shared) return;
    const shared = at(.96, -1.02);
    for (let i = -4; i <= 4; i++) {
      const p = at(.96, -1.02 + .025 * i, .035 * i);
      curve(project(.5, .9 - i * .02), p, secondary, .49, .75, i === 0 && [.31,.62], scale * .22);
      curve(p, merge(.5, .91 - i * .02), secondary, .49, .75, i === 0 && [.62,.84], scale * .10);
    }
    block(.96, -1.02, 0, .42, .23, .46, secondary, .96, 6);
    caption(shared, "Shared expert", 1, secondary, 0, true);
  }

  function draft() {
    const { success: accent, danger: secondary } = colors;
    const { context, accepted, verified, rejected, position } = token.draft;
    const columns = Math.max(4, accepted.length + rejected.length);
    const point = (i, y = 0, z = 0) => at(-2.38 + 5 * i / columns, y, z);
    const root = point(0);
    const rim = [];
    for (let i = 0; i <= 44; i++) {
      const a = i / 44 * Math.PI * 2;
      const p = at(-3.02, Math.cos(a) * .56, Math.sin(a) * .56);
      rim.push(p);
      flight([p, root], fg, .45, .72, i % 11 === 0 && [0,.15]);
    }
    line(rim, fg, .94);
    function bundle(from, to, ink, spread, step) {
      for (let i = -5; i <= 5; i++) {
        curve(from, to, ink, i === 0 ? .94 : .28, i === 0 ? 1.42 : .7, i === 0 && step != null && [.15 + step * .85 / (accepted.length + 1), .15 + (step + 1) * .85 / (accepted.length + 1)], i * unit * spread);
      }
    }
    function badge(p, ink, current) {
      const r = (current ? 10 : 6) * Math.max(.8, unit);
      ctx.globalAlpha = .9;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.strokeStyle = ink;
      ctx.lineWidth = current ? 2 : 1;
      ctx.stroke();
      node(p, ink, current ? 2.4 : 1.35);
    }
    const split = point(accepted.length);
    const result = point(accepted.length + 1, .53);
    bundle(split, result, fg, 1.3, accepted.length);
    badge(result, fg, position === accepted.length);
    caption(result, verified, -1, fg, 0, true);
    let tail = split;
    rejected.forEach((word, i) => {
      const next = point(accepted.length + 1 + i, -.76 - i * .10);
      bundle(tail, next, secondary, 1.6);
      const [x, y] = next, r = 5 * Math.max(.78, unit);
      line([[x-r, y-r], [x+r, y+r]], secondary, 1, 1.8);
      line([[x-r, y+r], [x+r, y-r]], secondary, 1, 1.8);
      caption(next, word, 1, secondary, 0, true);
      tail = next;
    });
    badge(root, fg, false);
    caption(root, context, 1, muted, 0, true);
    accepted.forEach((word, i) => {
      const p = point(i + 1);
      bundle(point(i), p, accent, 2, i);
      badge(p, accent, position === i);
      caption(p, word, i % 2 ? 1 : -1, accent, 0, true);
    });
  }

  function context() {
    const { fresh, output, total } = contextCounts(run, token);
    const peak = Math.max(1, run.cached ?? 0, fresh ?? 0, output ?? 0);
    const trays = [
      { ink: accent, name: "Reused", size: run.cached },
      { ink: fg, name: run.cached == null ? "Input" : "New input", size: fresh },
      { ink: secondary, name: "Output", size: output },
    ].filter(t => t.size != null).map((t, i, visible) => ({ ...t, x: (i - (visible.length - 1) / 2) * 2.08 }));
    const height = (size) => .08 + .62 * Math.sqrt((size ?? 0) / peak);
    for (const { x, ink, name, size } of trays.toReversed()) {
      const dy = height(size);
      const extent = .77;
      const countY = size ? Math.max(3, Math.round(26 * dy)) : 0;
      for (let j = 0; j < countY; j++) {
        const y = (j / (countY - 1) - .5) * dy;
        const p = (u, v) => at(x + extent * (u * 2 - 1), y, (v * 2 - 1) * extent);
        const a = p(0, 0), b = p(1, 0), c = p(1, 1), d = p(0, 1);
        line([a,b,c,d], back, .58, 0, true);
        line([a,b,c,d], ink, .09, 0, true);
        line([a,b,c,d,a], ink, .83, .92);
        for (let k = 1; k < 24; k++) {
          const f = k / 24;
          line([p(f, 0), p(f, 1)], ink, .32, .71);
          line([p(0, f), p(1, f)], ink, .32, .71);
          if (k % 2 === 0) mark(p(0, f), ink, .78, 1.65);
        }
      }
      caption(at(x, dy / 2, -.68), small ? name : `${name} · ${count(size)}`, -1, ink, 0, true);
      if (small) caption(at(x, -dy / 2, .65), count(size), 1, ink, 0, true);
    }
    for (let i = 1; i < trays.length; i++) {
      const a = trays[i - 1], b = trays[i];
      if (!a.size || !b.size) continue;
      const ink = a.ink === accent ? accent : secondary;
      for (let j = 0; j < 26; j++) {
        const z = (j / 25 - .5) * 1.36;
        const p = at(a.x + .68, height(a.size) / 2, z), q = at(b.x - .7, height(b.size) / 2, z);
        const phase = [(i - 1) / (trays.length - 1), i / (trays.length - 1)];
        curve(p, q, ink, .55, .9, j % 6 === 0 && phase, -scale * .32);
        if (j % 4 === 0) node(q, ink, 1.15);
      }
    }
    if (total != null) caption(at(0, -height(fresh) / 2, .77), `${count(total)} total tokens`, 1, muted);
  }

  grid();
  if (expansion > 0 && expansion < 1) unfold();
  else if (expansion === 0) backbone();
  else if (state.view === "layer" || state.view === "model") cutaway();
  else if (state.view === "draft") draft();
  else context();
  annotations();
  ctx.globalAlpha = 1;
  return { hits, paths, crossings };
}

export function createScene(canvas, { onPick, onHover, onDrag, signal }) {
  const ctx = canvas.getContext("2d");
  const base = document.createElement("canvas");
  const art = base.getContext("2d");
  const pointers = new Map();
  let w, h, ratio, model, cam, hits = [], paths = [], crossings = [];
  let pending = 0, dirty = true, visible = true, resizePending = true, colors;
  let hover, drag, angle, elevation, zoom, transition;

  function reset() {
    if (hover) showHover();
    transition = null;
    angle = .58;
    elevation = .42;
    zoom = 1;
    request();
  }

  function refresh() {
    resizePending = false;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width === w && bounds.height === h) return;
    w = bounds.width;
    h = bounds.height;
    if (w < 1 || h < 1) return;
    ratio = Math.max(1, Math.min(2.5, Math.max(2, devicePixelRatio || 1), Math.sqrt(6000000 / (w * h))));
    base.width = canvas.width = Math.floor(w * ratio);
    base.height = canvas.height = Math.floor(h * ratio);
    art.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function request() {
    if (signal.aborted) return;
    dirty = true;
    if (!pending && visible) pending = requestAnimationFrame(paint);
  }

  function paint(now) {
    pending = 0;
    if (resizePending) refresh();
    if (!visible || !w || !h || !model) return;
    if (!model.token && model.view !== "context" && model.view !== "model") return;
    if (dirty || transition) {
      let expansion = model.view === "model" ? 0 : 1;
      if (transition) {
        const t = clamp((now - transition.start) / transition.duration, 0, 1);
        expansion = mix(transition.from, expansion, t);
        transition.current = expansion;
        if (t === 1) transition = null;
      }
      art.clearRect(0, 0, w, h);
      cam = camera(w, h, angle, elevation, zoom, expansion);
      colors = palette(canvas);
      ({ hits, paths, crossings } = drawing(art, w, h, cam, colors, { ...model, hover }, expansion));
      dirty = false;
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    if (transition) {
      pending = requestAnimationFrame(paint);
    } else if (model.playing && !model.reduce && paths.length && model.duration >= 100) {
      const phase = clamp((now - model.started) / model.duration, 0, 1);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const head = clamp(cam.scale / 32, 2, 5);
      ctx.save();
      for (const { progress, corners, contacts } of crossings) {
        const age = phase - progress;
        if (age < -.012 || age > .064) continue;
        const light = age < 0 ? 1 + age / .012 : (1 - age / .064) ** 2;
        ctx.globalAlpha = light * .83;
        ctx.beginPath();
        ctx.moveTo(...corners[0]);
        for (let i = 1; i <= 3; i++) ctx.lineTo(...corners[i]);
        ctx.closePath();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = Math.max(1, head * .38);
        ctx.stroke();
        ctx.fillStyle = colors.fg;
        for (const [x,y] of contacts) ctx.fillRect(x - head/2, y - head/2, head, head);
      }
      ctx.restore();
      for (const { points, interval: [start, end] } of paths) {
        if (phase < start || phase > end) continue;
        const u = (phase - start) / (end - start) * (points.length - 1);
        const k = Math.min(Math.floor(u), points.length - 2);
        const [x, y] = between(points[k], points[k + 1], u - k);
        ctx.fillStyle = colors.fg;
        if (model.view === "model") {
          ctx.beginPath();
          ctx.moveTo(...points[Math.max(k - 6, 0)]);
          for (let p = Math.max(k - 5, 0); p <= k; p++) ctx.lineTo(...points[p]);
          ctx.lineTo(x,y);
          ctx.lineWidth = Math.max(1, head * .38);
          ctx.strokeStyle = colors.fg;
          ctx.stroke();
        }
        ctx.fillRect(Math.round(x - head/2), Math.round(y - head/2), head, head);
      }
      if (phase < 1) pending = requestAnimationFrame(paint);
    }
  }

  function pick(x, y, touch = false) {
    if (transition) return;
    let expert, layer, closestExpert = Infinity, closestLayer = Infinity;
    for (const hit of hits) {
      const { corners } = hit;
      let inside = false, edge = Infinity;
      for (let i = 0; i < corners.length; i++) {
        const [ax, ay] = corners[i];
        const [bx, by] = corners[(i + 1) % corners.length];
        const dx = bx - ax, dy = by - ay;
        if ((ay > y) !== (by > y) && x < ax + dx * (y - ay) / dy) inside = !inside;
        if (i === 3 && hit.layer > 0 && hit.layer !== model.layer) continue;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        edge = Math.min(edge, Math.hypot(x - ax - t * dx, y - ay - t * dy));
      }
      if (hit.layer != null) {
        if (!inside && edge > (touch ? 6 : 4)) continue;
        const score = inside && hit.layer === model.layer ? -1 : edge;
        if (score < closestLayer) {
          closestLayer = score;
          layer = hit;
        }
      } else {
        if (!inside && edge > (touch ? 10 : 4)) continue;
        const distance = Math.hypot(x - hit.center[0], y - hit.center[1]);
        const score = inside ? -1 : edge + distance * .01;
        if (score <= closestExpert) {
          closestExpert = score;
          expert = hit;
        }
      }
    }
    return expert ?? layer;
  }

  function showHover(hit, x, y) {
    if (hover?.layer !== hit?.layer || hover?.rank !== hit?.rank) {
      hover = hit;
      canvas.style.cursor = hit ? "pointer" : "";
      request();
    }
    onHover?.(hit, x, y);
  }

  function changeZoom(factor) {
    if (hover) showHover();
    zoom = clamp(zoom * factor, .56, 3.6);
    request();
  }

  function distance() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const { pointerId: id, offsetX: x, offsetY: y } = event;
    canvas.setPointerCapture(id);
    pointers.set(id, { x, y });
    drag = { x, y, angle, elevation, moved: pointers.size > 1, span: pointers.size === 2 ? distance() : 0 };
    showHover();
    onDrag?.();
  });
  canvas.addEventListener("pointermove", (event) => {
    const { pointerId: id, offsetX: x, offsetY: y } = event;
    if (!pointers.has(id)) {
      if (event.pointerType === "mouse" && !model?.playing) showHover(pick(x, y), x, y);
      return;
    }
    pointers.set(id, { x, y });
    if (pointers.size === 2) {
      const span = distance();
      if (drag.span) changeZoom(span / drag.span);
      drag.span = span;
    } else if (pointers.size === 1 && Math.hypot(x - drag.x, y - drag.y) > 4) {
      drag.moved = true;
      angle = clamp(drag.angle + (x - drag.x) * .005, .075, 1.51);
      elevation = clamp(drag.elevation + (y - drag.y) * .005, .05, 1.25);
      request();
    }
  });
  function release(event) {
    const { pointerId: id, offsetX: x, offsetY: y } = event;
    if (!pointers.delete(id)) return;
    if (!drag.moved && event.type === "pointerup") {
      const hit = pick(x, y, event.pointerType === "touch");
      if (hit) onPick?.(hit);
    }
    if (pointers.size === 1) drag = { ...pointers.values().next().value, angle, elevation, moved: true };
    if (pointers.size === 0) drag = null;
  }
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(event, release);
  canvas.addEventListener("pointerleave", () => showHover());
  canvas.addEventListener("wheel", (event) => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    changeZoom(Math.exp(-event.deltaY * .0014));
  }, { passive: false });
  const resize = new ResizeObserver(() => {
    resizePending = true;
    request();
  });
  resize.observe(canvas);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
  });
  intersection.observe(canvas);
  const theme = new MutationObserver(request);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", request, { signal });
  matchMedia("(forced-colors: active)").addEventListener("change", request, { signal });
  signal.addEventListener("abort", () => {
    resize.disconnect();
    intersection.disconnect();
    theme.disconnect();
    cancelAnimationFrame(pending);
  }, { once: true });
  document.fonts.ready.then(request);
  reset();
  return {
    update(next) {
      if (model?.view !== next.view) {
        const adjacent = (model?.view === "model" && next.view === "layer") || (model?.view === "layer" && next.view === "model");
        if (adjacent && model.run === next.run && !next.reduce) {
          const from = transition?.current ?? (model.view === "model" ? 0 : 1);
          const move = getComputedStyle(canvas).getPropertyValue("--sd-motion-move").trim();
          const duration = 2 * parseFloat(move) * (move.endsWith("ms") ? 1 : 1000);
          transition = duration > 0 ? { start: performance.now(), from, current: from, duration } : null;
        } else reset();
      }
      if (next.reduce) transition = null;
      if (hover && (model?.token !== next.token || model?.view !== next.view || model?.layer !== next.layer || next.playing)) showHover();
      model = next;
      request();
    },
    changeZoom, reset,
    clear() { model = null; hits = []; showHover(); },
  };
}
