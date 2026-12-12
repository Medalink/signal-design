import { getLabel } from "./labels.js";

const fields = ["newUsers", "existingUsers", "revenue", "acquisitionCost", "operatingCost"];
const metrics = {
  users: { stack: ["newUsers", "existingUsers"], columns: ["newUsers", "existingUsers", "users"] },
  revenue: { compare: "costs", columns: ["revenue", "costs", "net", "margin"] },
  costs: { stack: ["acquisitionCost", "operatingCost"], columns: ["acquisitionCost", "operatingCost", "costs", "costPerUser"] },
  roi: { columns: ["revenue", "costs", "net", "roi"] },
};

const label = (key) => getLabel(`sales.${key}`);
const ratio = (n, d) => d === 0 ? null : n / d;

function measures(period) {
  const { newUsers, existingUsers, revenue, acquisitionCost, operatingCost } = period;
  const costs = acquisitionCost + operatingCost;
  const net = revenue - costs;
  return {
    ...period, users: newUsers + existingUsers, costs, net,
    roi: ratio(net, costs), margin: ratio(net, revenue), costPerUser: ratio(acquisitionCost, newUsers),
  };
}

function summarize(periods) {
  const total = Object.fromEntries(fields.map((key) => [key, 0]));
  for (const period of periods) {
    for (const key of fields) {
      const value = period[key];
      if (!Number.isFinite(value) || value < 0) {
        throw new RangeError(`mountSalesTrend: supply a non-negative number for ${key} in ${period.label}`);
      }
      total[key] += value;
    }
  }
  return { rows: periods.map(measures), total: measures(total) };
}

function formatters(locale, currency) {
  const number = (options) => new Intl.NumberFormat(locale, options);
  const money = { style: "currency", currency, minimumFractionDigits: 0 };
  const short = { notation: "compact", maximumFractionDigits: 1 };
  const integers = number();
  const amount = number(money);
  const unitCost = number({ style: "currency", currency });
  const percent = number({ style: "percent", maximumFractionDigits: 1 });
  const count = number(short);
  const price = number({ ...money, ...short });
  return (key, value, compact = false) => {
    if (value == null) return "—";
    if (key === "roi" || key === "margin") return percent.format(value);
    if (key === "costPerUser") return unitCost.format(value);
    const quantity = key === "users" || key === "newUsers" || key === "existingUsers";
    if (!compact) return (quantity ? integers : amount).format(value);
    return (quantity ? count : price).formatToParts(value)
      .map((part) => part.type === "compact" && part.value === "K" ? "k" : part.value).join("");
  };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function choices(className, name, items, select) {
  const group = element("div", className);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label(name));
  items.forEach((text, index) => {
    const button = element("button", "", text);
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === 0));
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      for (const item of group.children) item.setAttribute("aria-pressed", String(item === button));
      select(index);
    });
    group.append(button);
  });
  return group;
}

function dataTable(metric, rows, total, format) {
  const wrap = element("div", "sd-table-wrap");
  const table = element("table", "sd-table sd-table-compact");
  table.setAttribute("data-stack", "");
  table.setAttribute("aria-label", label(metric));
  const columns = metrics[metric].columns;
  const head = table.createTHead().insertRow();
  for (const key of ["period", ...columns]) {
    const cell = element("th", key === "period" ? "" : "sd-num", label(key));
    cell.scope = "col";
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of [...rows, total]) {
    const tr = body.insertRow();
    const title = element("th", "", row === total ? label("total") : row.label);
    title.scope = "row";
    tr.append(title);
    for (const key of columns) {
      const td = element("td", "sd-num", format(key, row[key]));
      td.dataset.label = label(key);
      tr.append(td);
    }
  }
  wrap.append(table);
  return wrap;
}

const SVG = "http://www.w3.org/2000/svg";

function drawLines(rows, metric, position) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  const baseline = 100 - position(0);
  const x = (i) => (i + 0.5) * 100 / rows.length;
  const path = (tag, points, secondary) => {
    const shape = document.createElementNS(SVG, tag);
    shape.setAttribute("points", points);
    if (secondary) shape.setAttribute("data-secondary", "");
    svg.append(shape);
  };
  for (const key of [metric, metrics[metric].compare].filter(Boolean)) {
    let start = 0;
    while (start < rows.length) {
      if (rows[start][key] == null) {
        start++;
        continue;
      }
      let end = start;
      const points = [];
      while (end < rows.length && rows[end][key] != null) {
        points.push(`${x(end)},${100 - position(rows[end][key])}`);
        end++;
      }
      if (points.length > 1) {
        if (key === metric) path("polygon", [`${x(start)},${baseline}`, ...points, `${x(end - 1)},${baseline}`].join(" "));
        path("polyline", points.join(" "), key !== metric);
      }
      start = end;
    }
  }
  return svg;
}

function plot(metric, rows, format, inspect) {
  const { stack, compare, columns } = metrics[metric];
  const values = rows.flatMap((row) => compare ? [row[metric], row[compare]] : [row[metric]]).filter((v) => v != null);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const span = high - low || 1;
  const position = (value) => (value - low) * 100 / span;
  const scroll = element("div", "sd-sales-scroll");
  const chart = element("div", "sd-sales-plot");
  const grid = element("div", "sd-sales-grid");
  grid.setAttribute("aria-hidden", "true");
  if (!stack) grid.append(drawLines(rows, metric, position));
  if (metric === "roi" && values.length) {
    const zero = element("span", "sd-sales-zero", format(metric, 0));
    zero.style.bottom = `${position(0)}%`;
    grid.append(zero);
  }
  chart.append(grid);
  scroll.append(chart);

  const buttons = [];
  let pinned = null;
  const read = (row) => {
    inspect(row);
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(rows[i] === pinned));
      button.toggleAttribute("data-current", rows[i] === row);
    });
  };

  rows.forEach((row, i) => {
    const button = element("button", "sd-sales-period");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    const details = columns.map((key) => `${label(key)} ${format(key, row[key])}`);
    button.setAttribute("aria-description", details.join(", "));
    const track = element("span", "sd-sales-track");
    const value = row[metric];
    const mark = element("b", "sd-sales-value", format(metric, value, true));
    mark.style.bottom = `${position(value ?? 0)}%`;
    if (stack) {
      const bar = element("span", "sd-sales-column");
      bar.style.height = `${position(value)}%`;
      for (const key of stack) {
        const segment = element("i");
        segment.style.flexGrow = String(value ? row[key] / value : 0);
        bar.append(segment);
      }
      track.append(bar);
    } else {
      for (const key of [metric, compare]) {
        if (!key || row[key] == null) continue;
        const point = element("i", "sd-sales-point");
        point.style.bottom = `${position(row[key])}%`;
        if (key === compare) point.setAttribute("data-secondary", "");
        track.append(point);
      }
      if (value < 0 || (compare && row[compare] > value)) mark.setAttribute("data-below", "");
    }
    track.append(mark);
    button.append(track, element("span", "sd-sales-tick", row.label));
    chart.append(button);
    buttons.push(button);

    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && !pinned) read(row);
    });
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) read(row);
    });
    button.addEventListener("blur", () => read(pinned));
    button.addEventListener("click", () => {
      button.focus({ preventScroll: true });
      pinned = pinned === row ? null : row;
      read(pinned);
    });
    button.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        pinned = null;
        read(null);
        return;
      }
      const step = getComputedStyle(chart).direction === "rtl" ? -1 : 1;
      const next = { ArrowRight: i + step, ArrowLeft: i - step, Home: 0, End: rows.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      buttons[next]?.focus();
    });
  });
  chart.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") read(pinned);
  });
  return scroll;
}

export function mountSalesTrend(root, { ranges, locale, currency = "USD" }) {
  const format = formatters(locale, currency);
  const groups = ranges.map(({ label, periods }) => ({ label, ...summarize(periods) }));
  let metric = "users";
  let range = groups[0];
  const names = Object.keys(metrics);
  const bar = element("div", "sd-sales-bar");
  bar.append(choices("sd-nav", "metric", names.map(label), (index) => {
    metric = names[index];
    render();
  }));
  if (groups.length > 1) {
    bar.append(choices("sd-seg sd-seg-inline sd-seg-wrap", "range", groups.map((r) => r.label), (index) => {
      range = groups[index];
      render();
    }));
  }
  const view = element("div", "sd-sales-view");
  const details = element("details", "sd-sales-data");
  const summary = element("summary", "", label("viewData"));
  const data = element("div");
  details.append(summary, data);
  const container = element("div", "sd-chart sd-sales-trend");
  container.append(bar, view, details);
  root.replaceChildren(container);

  function render() {
    const { rows = [], total } = range ?? {};
    details.hidden = !rows.length;
    if (!rows.length) {
      view.replaceChildren(element("p", "sd-muted", label("empty")));
      return;
    }
    const header = element("div", "sd-sales-summary");
    const headline = element("div", "sd-sales-total");
    const number = element("b");
    const title = element("span");
    headline.append(number, title);
    const key = element("dl", "sd-sales-key");
    const breakdown = metrics[metric].stack ?? ["costs", "net"];
    const readings = breakdown.map((name) => {
      const item = element("div");
      const value = element("dd");
      item.append(element("dt", "", label(name)), value);
      key.append(item);
      return value;
    });
    header.append(headline, key);
    const inspect = (row) => {
      const values = row ?? total;
      number.textContent = format(metric, values[metric]);
      title.textContent = row ? `${row.label} · ${label(metric)}` : label(metric + "Title");
      breakdown.forEach((name, i) => { readings[i].textContent = format(name, values[name]); });
    };
    inspect(null);
    container.dataset.metric = metric;
    view.replaceChildren(header, plot(metric, rows, format, inspect));
    data.replaceChildren(dataTable(metric, rows, total, format));
    if (metric !== "users") data.prepend(element("p", "sd-muted", label(metric + "Formula")));
  }

  render();
  return { destroy: () => container.remove() };
}
