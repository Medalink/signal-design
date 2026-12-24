import { renderBar } from "./bar.js";
import { gameIcon } from "./icon.js";
import { closeDialog, openDialog } from "../dialog.js";

function seedRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawSaveThumb(canvas, seed = 1) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = 320;
  const h = 180;
  canvas.width = w;
  canvas.height = h;
  const cs = getComputedStyle(canvas);
  const bg = cs.getPropertyValue("--sd-tone-0").trim();
  const mid = cs.getPropertyValue("--sd-tone-2").trim();
  const line = cs.getPropertyValue("--sd-line-strong").trim();
  const fg = cs.getPropertyValue("--sd-fg").trim();
  const accent = cs.getPropertyValue("--sd-accent").trim();
  const warn = cs.getPropertyValue("--sd-warning").trim();

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const rng = seedRng(seed * 9176 + 13);
  const horizon = 74 + Math.round(rng() * 28);

  ctx.fillStyle = mid;
  ctx.fillRect(0, horizon, w, h - horizon);

  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const x = Math.round((w / 6) * i + 20);
    const pw = 14 + Math.round(rng() * 18);
    const ph = 32 + Math.round(rng() * 44);
    ctx.fillStyle = i % 2 === 0 ? mid : bg;
    ctx.fillRect(x, horizon - ph, pw, ph);
    ctx.strokeRect(x + 0.5, horizon - ph + 0.5, pw, ph);
  }

  ctx.strokeStyle = line;
  for (let y = horizon + 12; y < h; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }

  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(w * (0.35 + rng() * 0.3), horizon + 44, 24 + rng() * 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.9;
  ctx.fillStyle = seed % 2 === 0 ? accent : warn;
  ctx.fillRect(Math.round(w * (0.28 + rng() * 0.44)), horizon - 12, 4, 4);
  ctx.fillStyle = fg;
  ctx.fillRect(Math.round(w * (0.4 + rng() * 0.2)), horizon + 20, 6, 12);
  ctx.globalAlpha = 1;
}

export function renderSaves(gridEl, saves, options = {}) {
  if (!gridEl) return;
  gridEl.replaceChildren();
  for (let i = 0; i < saves.length; i++) {
    const save = saves[i];
    if (!save) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sd-game-save-empty";
      btn.dataset.slot = String(i);
      const title = document.createElement("strong");
      title.textContent = "Empty slot";
      const hint = document.createElement("span");
      hint.textContent = "Create save";
      btn.append(title, hint);
      btn.addEventListener("click", () => options.onCreate?.(i));
      gridEl.append(btn);
      continue;
    }

    const card = document.createElement("article");
    card.className = "sd-game-save-card";
    card.dataset.key = save.id;

    const canvas = document.createElement("canvas");
    canvas.className = "sd-game-save-thumb";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Scene preview for ${save.place}`);
    card.append(canvas);

    const body = document.createElement("div");
    body.className = "sd-game-save-body";
    const h = document.createElement("h3");
    h.className = "sd-game-save-title";
    h.textContent = save.place;
    const meta = document.createElement("div");
    meta.className = "sd-game-save-meta";
    for (const text of [`Level ${save.level}`, save.playtime, save.character, save.date]) {
      const sp = document.createElement("span");
      sp.textContent = text;
      meta.append(sp);
    }
    body.append(h, meta);

    const actions = document.createElement("div");
    actions.className = "sd-game-save-actions";
    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "sd-btn sd-btn-sm";
    loadBtn.textContent = "Load";
    loadBtn.addEventListener("click", () => options.onLoad?.(save, i));
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "sd-btn sd-btn-ghost sd-btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => options.onDelete?.(save, i, delBtn));
    actions.append(loadBtn, delBtn);

    card.append(body, actions);
    gridEl.append(card);
    drawSaveThumb(canvas, save.seed);
  }
}

export function mountSocial(root, data, options = {}) {
  if (!root || !data) return { destroy() {} };
  const guildBody = root.querySelector("[data-role='guild-body']");
  const sortBtns = [...root.querySelectorAll(".sd-game-sort-btn")];
  const queueBtn = root.querySelector("[data-action='toggle-queue']");
  const queueStatus = root.querySelector("[data-role='queue-status']");
  const readyBtn = root.querySelector("[data-action='ready-check']");
  const readyDialog = options.readyDialog ?? document.getElementById("dialog-ready-check");
  const readyList = readyDialog?.querySelector(".sd-game-ready-list");
  const readyFill = readyDialog?.querySelector(".sd-game-countdown-fill");
  const readyTimerEl = readyDialog?.querySelector("[data-role='ready-timer']");

  let sortKey = "name";
  let sortDir = 1;
  let queued = false;
  let queueStart = 0;
  let queueTimer = 0;
  let readyTimer = 0;
  let readyElapsed = 0;
  let readyMembers = [];

  function renderGuild() {
    if (!guildBody) return;
    const rows = [...data.guild].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * sortDir;
      return String(av).localeCompare(String(bv)) * sortDir;
    });
    guildBody.replaceChildren();
    for (const m of rows) {
      const tr = document.createElement("tr");
      const nameTd = document.createElement("td");
      nameTd.style.color = m.who;
      nameTd.textContent = m.name;
      const rankTd = document.createElement("td");
      rankTd.textContent = m.rank;
      const lvlTd = document.createElement("td");
      lvlTd.className = "sd-num";
      lvlTd.textContent = String(m.level);
      const roleTd = document.createElement("td");
      roleTd.textContent = m.role;
      const zoneTd = document.createElement("td");
      zoneTd.textContent = m.zone;
      const seenTd = document.createElement("td");
      seenTd.className = "sd-num";
      seenTd.textContent = m.lastSeen;
      tr.append(nameTd, rankTd, lvlTd, roleTd, zoneTd, seenTd);
      guildBody.append(tr);
    }
    for (const btn of sortBtns) {
      const th = btn.closest("th");
      const active = btn.dataset.sortKey === sortKey;
      th?.setAttribute("aria-sort", active ? (sortDir > 0 ? "ascending" : "descending") : "none");
    }
  }

  function updateQueueText() {
    if (!queueStatus) return;
    if (!queued) {
      queueStatus.textContent = "Not queued";
      return;
    }
    const sec = Math.floor((Date.now() - queueStart) / 1000);
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, "0");
    queueStatus.textContent = `Queued · ${m}:${s}`;
  }

  function toggleQueue() {
    queued = !queued;
    if (queueBtn) {
      queueBtn.textContent = queued ? "Leave queue" : "Join queue";
      queueBtn.setAttribute("aria-pressed", String(queued));
    }
    if (queued) {
      queueStart = Date.now();
      queueTimer = window.setInterval(updateQueueText, 1000);
    } else if (queueTimer) {
      clearInterval(queueTimer);
      queueTimer = 0;
    }
    updateQueueText();
  }

  function renderReadyList() {
    if (!readyList) return;
    readyList.replaceChildren();
    for (const m of readyMembers) {
      const li = document.createElement("li");
      li.className = "sd-game-ready-row";
      const name = document.createElement("span");
      name.style.color = m.who;
      name.textContent = `${m.name} · ${m.role}`;
      const st = document.createElement("span");
      st.className = "sd-status";
      st.dataset.tone = m.state === "ready" ? "success" : m.state === "declined" ? "danger" : "pending";
      st.textContent = m.state === "ready" ? "Ready" : m.state === "declined" ? "Declined" : "Waiting";
      li.append(name, st);
      readyList.append(li);
    }
  }

  function stopReady() {
    if (readyTimer) {
      clearInterval(readyTimer);
      readyTimer = 0;
    }
  }

  function openReadyCheck() {
    if (!readyDialog) return;
    stopReady();
    readyElapsed = 0;
    readyMembers = data.readyGroup.map((m, i) => ({ ...m, state: i === 0 ? "waiting" : "waiting" }));
    renderReadyList();
    if (readyTimerEl) readyTimerEl.textContent = "15s";
    if (readyFill) readyFill.style.setProperty("--_progress", "1");
    openDialog(readyDialog);
    readyTimer = window.setInterval(() => {
      readyElapsed += 0.25;
      const left = Math.max(0, 15 - readyElapsed);
      if (readyTimerEl) readyTimerEl.textContent = `${Math.ceil(left)}s`;
      if (readyFill) readyFill.style.setProperty("--_progress", String(left / 15));
      if (readyElapsed >= 1.5 && readyMembers[1]?.state === "waiting") readyMembers[1].state = "ready";
      if (readyElapsed >= 3 && readyMembers[2]?.state === "waiting") readyMembers[2].state = "ready";
      if (readyElapsed >= 4.75 && readyMembers[3]?.state === "waiting") readyMembers[3].state = "ready";
      if (readyElapsed >= 6.5 && readyMembers[4]?.state === "waiting") readyMembers[4].state = "ready";
      renderReadyList();
      if (left <= 0) {
        stopReady();
        closeDialog(readyDialog);
      }
    }, 250);
  }

  function onClick(event) {
    const sortBtn = event.target.closest?.(".sd-game-sort-btn");
    if (sortBtn) {
      const k = sortBtn.dataset.sortKey;
      if (sortKey === k) sortDir *= -1;
      else {
        sortKey = k;
        sortDir = 1;
      }
      renderGuild();
      return;
    }
    const friendAct = event.target.closest?.("[data-friend-action]");
    if (friendAct) {
      options.onFriendAction?.(friendAct.dataset.friendAction, friendAct.dataset.name);
      return;
    }
    if (event.target.closest?.("[data-action='toggle-queue']")) toggleQueue();
    if (event.target.closest?.("[data-action='ready-check']")) openReadyCheck();
  }

  function onReadyClick(event) {
    const accept = event.target.closest?.("[data-action='ready-accept']");
    const decline = event.target.closest?.("[data-action='ready-decline']");
    if (accept && readyMembers[0]) {
      readyMembers[0].state = "ready";
      renderReadyList();
      stopReady();
      setTimeout(() => closeDialog(readyDialog), 450);
    } else if (decline && readyMembers[0]) {
      readyMembers[0].state = "declined";
      renderReadyList();
      stopReady();
      setTimeout(() => closeDialog(readyDialog), 450);
    }
  }

  root.addEventListener("click", onClick);
  readyDialog?.addEventListener("click", onReadyClick);
  readyDialog?.addEventListener("close", stopReady);
  renderGuild();
  updateQueueText();

  return {
    openReadyCheck,
    destroy() {
      stopReady();
      if (queueTimer) clearInterval(queueTimer);
      root.removeEventListener("click", onClick);
      readyDialog?.removeEventListener("click", onReadyClick);
      readyDialog?.removeEventListener("close", stopReady);
    },
  };
}

export function mountQuestLog(root, quests, options = {}) {
  if (!root || !quests.length) return { syncObjectives() {}, destroy() {} };
  const listEl = root.querySelector(".sd-game-quest-list");
  const detailTitle = root.querySelector("[data-role='q-title']");
  const detailMeta = root.querySelector("[data-role='q-meta']");
  const detailText = root.querySelector("[data-role='q-text']");
  const objWrap = root.querySelector(".sd-game-quest-objectives");
  const rewardWrap = root.querySelector(".sd-game-quest-rewards");
  const trackBtn = root.querySelector("[data-action='track-quest']");
  const abandonBtn = root.querySelector("[data-action='abandon-quest']");

  let items = quests.map((q) => ({ ...q, tracked: Boolean(q.tracked) }));
  let selectedId = items[0]?.id ?? "";

  function renderList() {
    if (!listEl) return;
    listEl.replaceChildren();
    const zones = new Map();
    for (const q of items) {
      if (!zones.has(q.zone)) zones.set(q.zone, []);
      zones.get(q.zone).push(q);
    }
    for (const [zone, list] of zones) {
      const group = document.createElement("div");
      group.className = "sd-game-quest-zone";
      const h = document.createElement("h3");
      h.className = "sd-game-quest-zone-title";
      h.textContent = zone;
      group.append(h);
      for (const q of list) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sd-game-quest-btn";
        btn.dataset.questId = q.id;
        btn.setAttribute("aria-current", q.id === selectedId ? "true" : "false");
        btn.tabIndex = q.id === selectedId ? 0 : -1;
        const name = document.createElement("span");
        name.textContent = q.title;
        const tag = document.createElement("span");
        tag.className = "sd-count";
        tag.textContent = q.tracked ? "★" : String(q.level);
        btn.append(name, tag);
        group.append(btn);
      }
      listEl.append(group);
    }
  }

  function renderDetail() {
    const q = items.find((i) => i.id === selectedId);
    if (!q) {
      if (detailTitle) detailTitle.textContent = "No active quests";
      if (detailMeta) detailMeta.textContent = "";
      if (detailText) detailText.textContent = "Pick up a contract inside the Bellfoundry or Ashfall Quays.";
      objWrap?.replaceChildren();
      rewardWrap?.replaceChildren();
      if (trackBtn) trackBtn.disabled = true;
      if (abandonBtn) abandonBtn.disabled = true;
      return;
    }
    if (trackBtn) {
      trackBtn.disabled = false;
      trackBtn.setAttribute("aria-pressed", String(q.tracked));
      trackBtn.textContent = q.tracked ? "Tracking" : "Track";
    }
    if (abandonBtn) abandonBtn.disabled = false;
    if (detailTitle) detailTitle.textContent = q.title;
    if (detailMeta) detailMeta.textContent = `${q.zone} · Level ${q.level}`;
    if (detailText) detailText.textContent = q.text;
    if (objWrap) {
      objWrap.replaceChildren();
      for (const o of q.objectives) {
        const row = document.createElement("div");
        row.className = "sd-game-quest-obj";
        row.dataset.objId = o.id;
        const head = document.createElement("div");
        head.className = "sd-game-quest-obj-head";
        const lbl = document.createElement("span");
        lbl.textContent = o.label;
        const cnt = document.createElement("span");
        cnt.className = "font-data text-fg-subtle";
        cnt.textContent = `${o.now} / ${o.max}`;
        head.append(lbl, cnt);
        const bar = document.createElement("div");
        bar.className = "sd-game-bar";
        bar.dataset.size = "resource";
        bar.dataset.resource = o.now >= o.max ? "health" : "mana";
        bar.setAttribute("role", "meter");
        bar.setAttribute("aria-label", o.label);
        renderBar(bar, { now: o.now, max: o.max }, { hit: false });
        row.append(head, bar);
        objWrap.append(row);
      }
    }
    if (rewardWrap) {
      rewardWrap.replaceChildren();
      for (const item of q.rewards.items) {
        const chip = document.createElement("span");
        chip.className = "sd-game-reward-item";
        chip.setAttribute("data-rarity", item.rarity);
        chip.innerHTML = `${gameIcon(item.icon, item.school ?? "physical")}<span>${item.name}</span>`;
        rewardWrap.append(chip);
      }
      const xpChip = document.createElement("span");
      xpChip.className = "sd-game-reward-item font-data";
      xpChip.textContent = `${q.rewards.xp.toLocaleString("en-US")} XP`;
      const goldChip = document.createElement("span");
      goldChip.className = "sd-game-reward-item font-data";
      goldChip.textContent = `${q.rewards.gold} silver`;
      rewardWrap.append(xpChip, goldChip);
    }
  }

  function onClick(event) {
    const btn = event.target.closest?.(".sd-game-quest-btn");
    if (btn) {
      selectedId = btn.dataset.questId;
      renderList();
      renderDetail();
      return;
    }
    if (event.target.closest?.("[data-action='track-quest']")) {
      const q = items.find((i) => i.id === selectedId);
      if (q) {
        q.tracked = !q.tracked;
        renderList();
        renderDetail();
        options.onTrack?.(q);
      }
    } else if (event.target.closest?.("[data-action='abandon-quest']")) {
      const idx = items.findIndex((i) => i.id === selectedId);
      if (idx >= 0) {
        const removed = items.splice(idx, 1)[0];
        selectedId = items[Math.min(idx, items.length - 1)]?.id ?? "";
        renderList();
        renderDetail();
        options.onAbandon?.(removed);
      }
    }
  }

  function onKeydown(event) {
    const btns = [...root.querySelectorAll(".sd-game-quest-btn")];
    const idx = btns.findIndex((b) => b.dataset.questId === selectedId);
    if (idx < 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = (idx + (event.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length;
      selectedId = btns[next].dataset.questId;
      renderList();
      renderDetail();
      root.querySelector(`.sd-game-quest-btn[data-quest-id='${selectedId}']`)?.focus();
    }
  }

  root.addEventListener("click", onClick);
  listEl?.addEventListener("keydown", onKeydown);
  renderList();
  renderDetail();

  return {
    syncObjectives(simQuests) {
      const active = items.find((i) => i.id === selectedId);
      let changed = false;
      for (const sq of simQuests) {
        for (const q of items) {
          const obj = q.objectives.find((o) => o.id === sq.id);
          if (obj && (obj.now !== sq.now || obj.max !== sq.max)) {
            obj.now = sq.now;
            obj.max = sq.max;
            if (active && q.id === active.id) changed = true;
          }
        }
      }
      if (changed) renderDetail();
    },
    destroy() {
      root.removeEventListener("click", onClick);
      listEl?.removeEventListener("keydown", onKeydown);
    },
  };
}

export function mountDialogue(root, nodes, options = {}) {
  if (!root || !nodes) return { destroy() {} };
  const speakerEl = root.querySelector(".sd-game-dialogue-speaker");
  const roleEl = root.querySelector(".sd-game-dialogue-role");
  const bodyEl = root.querySelector(".sd-game-dialogue-body");
  const repliesEl = root.querySelector(".sd-game-dialogue-replies");
  const startId = options.start ?? Object.keys(nodes)[0];
  let currentId = startId;
  let fullText = "";
  let shown = 0;
  let timer = 0;

  const isReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function stopTyping() {
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function finishTyping() {
    stopTyping();
    shown = fullText.length;
    if (bodyEl) bodyEl.textContent = fullText;
  }

  function renderNode(id) {
    const node = nodes[id];
    if (!node) return;
    currentId = id;
    stopTyping();
    if (speakerEl) {
      speakerEl.textContent = node.speaker;
      if (node.who) speakerEl.style.setProperty("--who", node.who);
    }
    if (roleEl) roleEl.textContent = node.role ?? "";
    fullText = node.text;
    if (isReduced()) {
      shown = fullText.length;
      if (bodyEl) bodyEl.textContent = fullText;
    } else {
      shown = 0;
      if (bodyEl) bodyEl.textContent = "";
      timer = window.setInterval(() => {
        shown = Math.min(fullText.length, shown + 3);
        if (bodyEl) bodyEl.textContent = fullText.slice(0, shown);
        if (shown >= fullText.length) stopTyping();
      }, 28);
    }

    if (repliesEl) {
      repliesEl.replaceChildren();
      const replies = node.replies ?? [];
      for (let i = 0; i < replies.length; i++) {
        const rep = replies[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sd-game-dialogue-reply";
        btn.dataset.replyIndex = String(i);
        const kbd = document.createElement("kbd");
        kbd.textContent = String(i + 1);
        const txt = document.createElement("span");
        txt.textContent = rep.label;
        btn.append(kbd, txt);
        btn.addEventListener("click", () => choose(i));
        repliesEl.append(btn);
      }
      if (!replies.length) {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "sd-game-dialogue-reply";
        const kbd = document.createElement("kbd");
        kbd.textContent = "1";
        const txt = document.createElement("span");
        txt.textContent = "Restart conversation";
        resetBtn.append(kbd, txt);
        resetBtn.addEventListener("click", () => renderNode(startId));
        repliesEl.append(resetBtn);
      }
    }
  }

  function choose(index) {
    const node = nodes[currentId];
    if (!node) return;
    if (!node.replies?.length) {
      renderNode(startId);
      return;
    }
    const reply = node.replies[index];
    if (!reply) return;
    options.onReply?.(reply, currentId);
    renderNode(reply.next);
  }

  function onBodyClick() {
    if (shown < fullText.length) finishTyping();
  }

  function onKeydown(event) {
    if (shown < fullText.length && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      finishTyping();
      return;
    }
    if (event.key >= "1" && event.key <= "9") {
      const idx = Number(event.key) - 1;
      const node = nodes[currentId];
      if (idx === 0 && !node?.replies?.length) {
        event.preventDefault();
        renderNode(startId);
      } else if (node?.replies?.[idx]) {
        event.preventDefault();
        choose(idx);
      }
    }
  }

  bodyEl?.addEventListener("click", onBodyClick);
  root.addEventListener("keydown", onKeydown);
  renderNode(startId);

  return {
    go: renderNode,
    finishTyping,
    destroy() {
      stopTyping();
      bodyEl?.removeEventListener("click", onBodyClick);
      root.removeEventListener("keydown", onKeydown);
    },
  };
}