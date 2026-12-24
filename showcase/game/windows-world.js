import { generateWorldSpec, mountWorldMap } from "../../src/js/game/map.js";
import { mountQuestLog, mountSocial } from "../../src/js/game/menu.js";
import { SOCIAL_DATA, SOCIAL_FRIENDS, createInitialQuests } from "./windows-data.js";

export function createWorldWindows(root, { manager, encounter, onTrackChange, onSocialAction, onQuestToast }) {
  const mapWin = root.querySelector("#win-map");
  const mapHost = root.querySelector("#win-worldmap-host");
  const questsWin = root.querySelector("#win-quests");
  const questsHost = root.querySelector("#win-questlog-host");
  const socialWin = root.querySelector("#win-social");
  const socialHost = root.querySelector("#win-social-host");
  const friendsList = root.querySelector("#win-friends-list");
  const readyDialog = root.querySelector("#dialog-ready-check");

  const worldSpec = generateWorldSpec(73);
  let trackedPin = null;
  let trackedEncounterIds = new Set();
  let extraTracked = [];
  const worldMap = mapHost
    ? mountWorldMap(mapHost, worldSpec, {
        onTrackPin(pinId, pin) {
          trackedPin = pin
            ? {
                id: pin.id,
                name: pin.name,
                tone: pin.tone ?? "accent",
                x: pin.x,
                y: pin.y,
                liveBoss: pin.id === "kethar",
              }
            : null;
          syncHudTracked();
          if (pin) onQuestToast?.("Tracking pin", pin.name);
        },
      })
    : null;
  let routeIdx = 0;

  root.querySelector("#win-wm-zin")?.addEventListener("click", () => worldMap?.zoomBy(1.25));
  root.querySelector("#win-wm-zout")?.addEventListener("click", () => worldMap?.zoomBy(0.8));
  root.querySelector("#win-wm-reset")?.addEventListener("click", () => worldMap?.resetView());
  root.querySelector("#win-wm-fog")?.addEventListener("click", () => {
    if (!worldMap) return;
    const hidden = worldMap.getSpec().regions.find((r) => !r.discovered);
    if (hidden) {
      worldMap.setDiscovered(hidden.id, true);
      worldMap.focusRegion(hidden.id);
    } else {
      for (const r of worldMap.getSpec().regions) {
        if (r.id === "rimegate" || r.id === "kilns" || r.id === "spire") {
          worldMap.setDiscovered(r.id, false);
        }
      }
    }
  });
  root.querySelector("#win-wm-route")?.addEventListener("click", () => {
    if (!worldMap) return;
    routeIdx = (routeIdx + 1) % worldSpec.routes.length;
    worldMap.setActiveRoute(worldSpec.routes[routeIdx].id);
  });

  if (friendsList) {
    friendsList.textContent = "";
    for (const f of SOCIAL_FRIENDS) {
      const li = document.createElement("li");
      li.className = "sd-game-friend-row";
      const av = document.createElement("span");
      av.className = "sd-avatar sd-avatar-md";
      av.style.setProperty("--tone", f.who);
      av.textContent = f.name[0];
      const info = document.createElement("div");
      info.className = "sd-game-friend-info";
      const nm = document.createElement("span");
      nm.className = "sd-game-friend-name";
      nm.style.setProperty("--who", f.who);
      const dot = document.createElement("span");
      dot.className = "sd-dot";
      dot.dataset.tone = f.tone;
      if (f.status === "offline") dot.dataset.shape = "hollow";
      nm.append(dot, document.createTextNode(f.name));
      const act = document.createElement("span");
      act.className = "sd-game-friend-activity";
      act.textContent = f.activity;
      info.append(nm, act);
      const btns = document.createElement("div");
      btns.className = "sd-game-friend-actions";
      const wh = document.createElement("button");
      wh.type = "button";
      wh.className = "sd-btn sd-btn-ghost sd-btn-sm";
      wh.dataset.friendAction = "whisper";
      wh.dataset.name = f.name;
      wh.textContent = "Whisper";
      const inv = document.createElement("button");
      inv.type = "button";
      inv.className = "sd-btn sd-btn-sm";
      inv.dataset.friendAction = "invite";
      inv.dataset.name = f.name;
      inv.disabled = f.status === "offline";
      inv.textContent = "Invite";
      btns.append(wh, inv);
      li.append(av, info, btns);
      friendsList.append(li);
    }
  }

  const questData = createInitialQuests();
  const trackedIds = new Set(questData.filter((q) => q.tracked).map((q) => q.id));

  function syncHudTracked() {
    const encounterTracked = new Set();
    if (trackedIds.has("silence-foundry")) {
      encounterTracked.add("q-bell");
      encounterTracked.add("q-chorus");
      encounterTracked.add("q-interrupt");
    }
    const extraQuests = [];
    for (const q of questData) {
      if (q.id !== "silence-foundry" && trackedIds.has(q.id)) {
        extraQuests.push({
          id: q.id,
          name: q.title,
          kind: "side",
          tone: "accent",
          objectives: q.objectives.map((o) => ({ id: o.id, text: o.label, now: o.now, max: o.max })),
        });
      }
    }
    trackedEncounterIds = encounterTracked;
    extraTracked = extraQuests;
    onTrackChange?.({
      encounterTracked: trackedEncounterIds,
      extraQuests: extraTracked,
      trackedPin,
      onUntrackPin(pinId) {
        if (trackedPin?.id === pinId) {
          trackedPin = null;
          worldMap?.setTrackedPin(null);
        }
      },
    });
  }

  const questCtrl = questsHost
    ? mountQuestLog(questsHost, questData, {
        onTrack(q) {
          if (q.tracked) trackedIds.add(q.id);
          else trackedIds.delete(q.id);
          syncHudTracked();
          onQuestToast?.(q.tracked ? "Quest tracked" : "Quest untracked", q.title);
        },
        onAbandon(q) {
          trackedIds.delete(q.id);
          syncHudTracked();
          onQuestToast?.("Quest abandoned", q.title);
        },
      })
    : null;

  const socialCtrl = socialHost
    ? mountSocial(socialHost, SOCIAL_DATA, {
        readyDialog,
        onFriendAction: (action, name) => onSocialAction?.(action, name),
      })
    : null;

  let mapRenderAt = -1;

  function buildMapState(st) {
    const bossX = st.boss ? st.boss.x * 1.8 : 0;
    const bossY = st.boss ? st.boss.y * 1.8 : 12;
    const pins = worldMap
      ? worldMap.getPins().map((p) => (p.id === "kethar" && st.boss ? { ...p, x: bossX, y: bossY } : p))
      : undefined;
    return {
      player: st.player ? { x: st.player.x * 1.6, y: st.player.y * 1.6, facing: st.player.facing } : undefined,
      pins,
      trackedPinId: trackedPin?.id ?? null,
    };
  }

  manager.register("map", mapWin, {
    title: "World map",
    onOpen: () => {
      mapRenderAt = -1;
      const st = encounter.state;
      worldMap?.render(buildMapState(st), st.time);
      const ev = new CustomEvent("sd:minimap-view", { detail: { view: null } });
      root.dispatchEvent(ev);
      if (ev.detail.view && worldMap) {
        worldMap.travelFrom(ev.detail.view, { coordScale: 1.6 });
      }
    },
  });

  manager.register("quests", questsWin, {
    title: "Quests",
    onOpen: () => {
      questCtrl?.syncObjectives(encounter.state.quests);
    },
  });

  manager.register("social", socialWin, {
    title: "Social",
  });

  syncHudTracked();

  return {
    handleEvent(e) {
      if (e.type === "quest") {
        questCtrl?.syncObjectives(encounter.state.quests);
      }
    },
    renderFast(state, time) {
      if (worldMap && manager.isOpen("map") && (mapRenderAt < 0 || time - mapRenderAt >= 0.1)) {
        mapRenderAt = time;
        worldMap.render(buildMapState(state), time);
      }
    },
    reset() {
      questCtrl?.syncObjectives(encounter.state.quests);
      mapRenderAt = -1;
    },
    destroy() {
      worldMap?.destroy();
      questCtrl?.destroy();
      socialCtrl?.destroy();
    },
  };
}
