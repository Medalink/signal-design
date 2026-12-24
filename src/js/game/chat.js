import { hideItemTooltip, showItemTooltip } from "./item-slot.js";

import { hideTip, isTipPinned } from "./tip.js";

import { BOTTOM_THRESHOLD, DEFAULT_CHAT_CAP, DEFAULT_IDLE_SECONDS, cap, formatClock, isNearBottom, scheduleScrollBottom, setText } from "./log-shared.js";

const CHAT_STATE = new WeakMap();

const CHAT_TAB_CHANNELS = {
  general: new Set(["say", "party", "raid", "guild", "whisper", "system"]),
  party: new Set(["party", "whisper", "system"]),
  raid: new Set(["raid", "whisper", "system"]),
  whisper: new Set(["whisper"]),
  combat: new Set(["combat"]),
};

const CHANNEL_LABELS = {
  say: "Say",
  party: "Party",
  raid: "Raid",
  guild: "Guild",
  whisper: "Whisper",
  system: "System",
  combat: "Combat",
};

function ensureChatState(host) {
  let state = CHAT_STATE.get(host);
  if (state) return state;
  const list = host.querySelector(".sd-game-chat-list");
  const jump = host.querySelector(".sd-game-chat-jump");
  const compose = host.querySelector(".sd-game-chat-compose");
  const input = host.querySelector(".sd-game-chat-input");
  const hint = host.querySelector(".sd-game-chat-hint");
  const openBtn = host.querySelector(".sd-game-chat-open-btn");
  const selectedTab = host.querySelector('[role="tab"][aria-selected="true"]');
  state = {
    list,
    jump,
    compose,
    input,
    hint,
    openBtn,
    tab: selectedTab?.dataset.channel || "general",
    maxLines: Number(host.dataset.maxLines) || DEFAULT_CHAT_CAP,
    unread: 0,
    idleSeconds: Number(host.dataset.idleSeconds) || DEFAULT_IDLE_SECONDS,
    lastActivityAt: null,
    idle: false,
    onSend: null,
    wired: false,
    items: new WeakMap(),
    sendChannel: "say",
  };
  CHAT_STATE.set(host, state);
  return state;
}

function syncChatJump(state) {
  if (!state.jump) return;
  if (state.unread > 0) {
    state.jump.hidden = false;
    setText(state.jump, `Jump to latest (${state.unread})`);
  } else {
    state.jump.hidden = true;
    setText(state.jump, "Jump to latest");
  }
}

function chatChannelMatches(tab, channel) {
  const allowed = CHAT_TAB_CHANNELS[tab] || CHAT_TAB_CHANNELS.general;
  return allowed.has(channel);
}

function applyChatFilter(state) {
  if (!state.list) return;
  for (const row of state.list.children) {
    row.hidden = !chatChannelMatches(state.tab, row.dataset.channel || "say");
  }
  state.unread = 0;
  state.atBottom = true;
  syncChatJump(state);
  if (state.list) scheduleScrollBottom(state, state.list);
}

export function setChatIdle(host, idle) {
  if (!host) return;
  const state = ensureChatState(host);
  const next = Boolean(idle);
  if (state.idle === next) return;
  state.idle = next;
  if (next) host.setAttribute("data-idle", "true");
  else host.removeAttribute("data-idle");
}

export function updateChatIdle(host, now) {
  if (!host || !Number.isFinite(now)) return;
  const state = ensureChatState(host);
  if (state.lastActivityAt === null) {
    state.lastActivityAt = now;
    return;
  }
  if (state.compose && !state.compose.hidden) {
    state.lastActivityAt = now;
    setChatIdle(host, false);
    return;
  }
  setChatIdle(host, now - state.lastActivityAt >= state.idleSeconds);
}

export function wakeChat(host, now) {
  if (!host) return;
  const state = ensureChatState(host);
  state.lastActivityAt = Number.isFinite(now) ? now : state.lastActivityAt;
  setChatIdle(host, false);
  if (state.lastActivityAt === null && typeof performance !== "undefined") {
    state.lastActivityAt = performance.now() / 1000;
  }
}

function openChatCompose(host, state) {
  if (!state.compose || !state.input) return;
  state.compose.hidden = false;
  if (state.hint) state.hint.hidden = true;
  setChatIdle(host, false);
  state.input.focus({ preventScroll: true });
}

function closeChatCompose(state, clear = false) {
  if (!state.compose || !state.input) return;
  if (clear) state.input.value = "";
  state.compose.hidden = true;
  if (state.hint) state.hint.hidden = false;
  state.openBtn?.focus({ preventScroll: true });
}

export function initChat(host, options = {}) {
  if (!host) return;
  const state = ensureChatState(host);
  if (Number.isFinite(options.maxLines)) state.maxLines = Math.max(10, options.maxLines);
  if (Number.isFinite(options.idleSeconds)) state.idleSeconds = Math.max(1, options.idleSeconds);
  if (typeof options.onSend === "function") state.onSend = options.onSend;
  if (options.sendChannel) state.sendChannel = options.sendChannel;
  if (state.wired) return;
  state.wired = true;

  host.addEventListener("sd:tab", (event) => {
    const channel = event.detail?.tab?.dataset?.channel;
    if (!channel) return;
    state.tab = channel;
    state.sendChannel = channel === "party" || channel === "raid" || channel === "whisper" ? channel : "say";
    const composeLabel = host.querySelector(".sd-game-chat-compose-channel");
    if (composeLabel) composeLabel.textContent = CHANNEL_LABELS[state.sendChannel] || "Say";
    applyChatFilter(state);
    wakeChat(host);
  });

  state.jump?.addEventListener("click", () => {
    if (!state.list) return;
    state.atBottom = true;
    state.list.scrollTop = state.list.scrollHeight;
    state.unread = 0;
    syncChatJump(state);
    wakeChat(host);
  });

  state.list?.addEventListener("scroll", () => {
    state.atBottom = isNearBottom(state.list);
    if (state.atBottom && state.unread > 0) {
      state.unread = 0;
      syncChatJump(state);
    }
    state.lastActivityAt = state.lastActivityAt !== null ? null : state.lastActivityAt;
    setChatIdle(host, false);
  }, { passive: true });

  state.openBtn?.addEventListener("click", () => openChatCompose(host, state));

  state.compose?.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = state.input?.value.trim() || "";
    if (text) {
      const payload = {
        type: "chat",
        time: Number(options.getTime?.() ?? 0),
        channel: state.sendChannel,
        from: options.playerName || "Corvin",
        who: options.playerWho || "var(--sd-extra)",
        text,
      };
      if (state.onSend) state.onSend(payload);
      else appendChat(host, payload);
    }
    closeChatCompose(state, true);
  });

  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.compose && !state.compose.hidden) {
      event.preventDefault();
      closeChatCompose(state, false);
      return;
    }
    if (event.key === "Enter" && state.compose?.hidden) {
      const inControl = event.target.closest?.("button, a, [role='tab']");
      if (!inControl || event.target === host || event.target === state.list) {
        event.preventDefault();
        openChatCompose(host, state);
      }
    }
  });

  const wake = () => {
    state.lastActivityAt = null;
    setChatIdle(host, false);
  };
  host.addEventListener("pointermove", wake, { passive: true });
  host.addEventListener("pointerdown", wake, { passive: true });
  host.addEventListener("focusin", wake);

  host.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const btn = event.target.closest?.(".sd-game-chat-item");
    if (!btn) return;
    const item = state.items.get(btn);
    if (item) showItemTooltip(btn, item, { mode: "hover", side: "top", align: "start", offset: 8 });
  });
  host.addEventListener("pointerout", (event) => {
    const btn = event.target.closest?.(".sd-game-chat-item");
    if (btn && !btn.contains(event.relatedTarget) && !isTipPinned(btn)) hideTip(btn);
  });
  let tipPinnedOnDown = false;
  host.addEventListener("pointerdown", (event) => {
    const btn = event.target.closest?.(".sd-game-chat-item");
    tipPinnedOnDown = Boolean(btn && isTipPinned(btn));
  }, { passive: true });
  host.addEventListener("focusin", (event) => {
    const btn = event.target.closest?.(".sd-game-chat-item");
    if (!btn) return;
    const item = state.items.get(btn);
    if (item) showItemTooltip(btn, item, { mode: "focus", side: "top", align: "start", offset: 8 });
  });
  host.addEventListener("focusout", (event) => {
    const btn = event.target.closest?.(".sd-game-chat-item");
    if (btn && !btn.contains(event.relatedTarget) && !isTipPinned(btn)) hideTip(btn);
  });
  host.addEventListener("click", (event) => {
    const btn = event.target.closest?.(".sd-game-chat-item");
    if (!btn) return;
    const item = state.items.get(btn);
    if (!item) return;
    if (tipPinnedOnDown) hideItemTooltip();
    else showItemTooltip(btn, item, { mode: "click", side: "top", align: "start", offset: 8 });
    tipPinnedOnDown = false;
  });
}

function buildChatLine(host, state, event, options) {
  const tpl = host.querySelector("template[data-chat-row]");
  const li = tpl?.content?.firstElementChild
    ? tpl.content.firstElementChild.cloneNode(true)
    : document.createElement("li");
  li.className = "sd-game-chat-line";
  const channel = event.channel || (event.type === "chat" ? "say" : "combat");
  li.dataset.channel = channel;
  if (event.key) li.dataset.key = String(event.key);

  let timeEl = li.querySelector(".sd-game-chat-time");
  if (!timeEl) {
    timeEl = document.createElement("span");
    timeEl.className = "sd-game-chat-time";
    li.append(timeEl);
  }
  timeEl.textContent = formatClock(event.time);

  let tagEl = li.querySelector(".sd-game-chat-channel");
  if (!tagEl) {
    tagEl = document.createElement("span");
    tagEl.className = "sd-game-chat-channel";
    li.append(tagEl);
  }
  tagEl.textContent = `[${CHANNEL_LABELS[channel] || cap(channel)}]`;

  let speakerEl = li.querySelector(".sd-game-chat-speaker");
  if (event.from) {
    if (!speakerEl) {
      speakerEl = document.createElement("span");
      speakerEl.className = "sd-game-chat-speaker";
      li.append(speakerEl);
    }
    const who = event.who || options.whoByName?.get?.(event.from) || null;
    if (who) speakerEl.style.setProperty("--who", who);
    else speakerEl.style.removeProperty("--who");
    speakerEl.textContent = channel === "whisper" ? `${event.from} whispers:` : `${event.from}:`;
  } else if (speakerEl) {
    speakerEl.remove();
  }

  let bodyEl = li.querySelector(".sd-game-chat-text");
  if (!bodyEl) {
    bodyEl = document.createElement("span");
    bodyEl.className = "sd-game-chat-text";
    li.append(bodyEl);
  }
  bodyEl.textContent = "";

  const item = event.item || options.item;
  if (event.text) {
    if (item && event.text.includes(item.name)) {
      const idx = event.text.indexOf(item.name);
      bodyEl.append(document.createTextNode(event.text.slice(0, idx)));
      bodyEl.append(makeItemLink(state, item));
      bodyEl.append(document.createTextNode(event.text.slice(idx + item.name.length)));
    } else {
      bodyEl.append(document.createTextNode(event.text));
      if (item) {
        bodyEl.append(document.createTextNode(" "));
        bodyEl.append(makeItemLink(state, item));
      }
    }
  } else if (item) {
    bodyEl.append(document.createTextNode("Looted "));
    bodyEl.append(makeItemLink(state, item));
  }

  li.hidden = !chatChannelMatches(state.tab, channel);
  return li;
}

function makeItemLink(state, item) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-chat-item";
  btn.dataset.rarity = item.rarity || "common";
  btn.textContent = `[${item.name}]`;
  btn.setAttribute("aria-label", `${item.name}, ${cap(item.rarity || "common")} item`);
  state.items.set(btn, item);
  return btn;
}

export function appendChat(host, event, options = {}) {
  if (!host || !event) return null;
  const state = ensureChatState(host);
  if (!state.list) return null;
  if (Number.isFinite(options.maxLines)) state.maxLines = Math.max(10, options.maxLines);

  const atBottom = state.atBottom !== undefined ? state.atBottom : isNearBottom(state.list);
  const prevScrollTop = atBottom ? 0 : state.list.scrollTop;
  const li = buildChatLine(host, state, event, options);
  state.list.append(li);

  let removedHeight = 0;
  while (state.list.children.length > state.maxLines) {
    const first = state.list.firstElementChild;
    if (!first) break;
    if (!atBottom && !first.hidden) removedHeight += first.offsetHeight + 4;
    first.remove();
  }

  if (atBottom) {
    scheduleScrollBottom(state, state.list);
  } else {
    state.list.scrollTop = Math.max(0, prevScrollTop - removedHeight);
    if (!li.hidden) {
      state.unread += 1;
      syncChatJump(state);
    }
  }
  return li;
}
