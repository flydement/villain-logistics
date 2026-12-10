(function () {
  "use strict";

  const { UNITS, TOWER_TYPES, SKILLS, CADENCES, TECHS, LEVELS, generateEndlessLevel } = window.VL_DATA;
  const SFX = window.VL_AUDIO;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const towerTooltip = document.getElementById("towerTooltip");
  const W = 760;
  const H = 460;

  function setupDPR() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupDPR();
  window.addEventListener("resize", setupDPR);

  // DOM refs
  const totalStarsEl = document.getElementById("totalStars");
  const endlessBestPill = document.getElementById("endlessBestPill");
  const btnEndless = document.getElementById("btnEndless");
  const btnTech = document.getElementById("btnTech");
  const techBadge = document.getElementById("techBadge");
  const levelSelect = document.getElementById("levelSelect");
  const btnPause = document.getElementById("btnPause");
  const btnSpeed = document.getElementById("btnSpeed");
  const btnReset = document.getElementById("btnReset");
  const btnMute = document.getElementById("btnMute");
  const hudBudget = document.getElementById("hudBudget");
  const hudBreach = document.getElementById("hudBreach");
  const hudQueueCount = document.getElementById("hudQueueCount");
  const hudPhase = document.getElementById("hudPhase");
  const breachBarFill = document.getElementById("breachBarFill");
  const buffBadges = document.getElementById("buffBadges");
  const laneBtns = document.getElementById("laneBtns");
  const cadenceBtns = document.getElementById("cadenceBtns");
  const unitShop = document.getElementById("unitShop");
  const queueSummary = document.getElementById("queueSummary");
  const queueList = document.getElementById("queueList");
  const btnUndo = document.getElementById("btnUndo");
  const btnLoadLast = document.getElementById("btnLoadLast");
  const btnClearQueue = document.getElementById("btnClearQueue");
  const btnLaunch = document.getElementById("btnLaunch");
  const levelTip = document.getElementById("levelTip");

  const skillSmoke = document.getElementById("skillSmoke");
  const skillRage = document.getElementById("skillRage");
  const skillShield = document.getElementById("skillShield");
  const smokeSub = document.getElementById("smokeSub");
  const smokeCdEl = document.getElementById("smokeCd");
  const rageCdEl = document.getElementById("rageCd");
  const shieldCdEl = document.getElementById("shieldCd");
  const smokeFill = document.getElementById("smokeFill");
  const rageFill = document.getElementById("rageFill");
  const shieldFill = document.getElementById("shieldFill");

  const overlay = document.getElementById("overlay");
  const modalStars = document.getElementById("modalStars");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const modalStats = document.getElementById("modalStats");
  const btnModalNext = document.getElementById("btnModalNext");
  const btnModalTweak = document.getElementById("btnModalTweak");
  const btnModalRetry = document.getElementById("btnModalRetry");

  const techOverlay = document.getElementById("techOverlay");
  const techList = document.getElementById("techList");
  const btnCloseTech = document.getElementById("btnCloseTech");
  const chkPureMode = document.getElementById("chkPureMode");
  const techStarCount = document.getElementById("techStarCount");

  // Save persistence
  const STORE_KEY_V2 = "villain_logistics_save_v2";
  const STORE_KEY_V1 = "villain_logistics_save_v1";
  let save = { cleared: {}, stars: {}, bestLeft: {}, muted: false, pureMode: false, endlessBest: 0 };
  try {
    const rawV2 = localStorage.getItem(STORE_KEY_V2);
    if (rawV2) {
      const p = JSON.parse(rawV2);
      if (p && typeof p === "object") {
        save = {
          cleared: p.cleared || {},
          stars: p.stars || {},
          bestLeft: p.bestLeft || {},
          muted: !!p.muted,
          pureMode: !!p.pureMode,
          endlessBest: Number(p.endlessBest) || 0
        };
      }
    } else {
      const rawV1 = localStorage.getItem(STORE_KEY_V1);
      if (rawV1) {
        const p = JSON.parse(rawV1);
        if (p && typeof p === "object") {
          save.cleared = p.cleared || {};
          save.bestLeft = p.bestLeft || {};
          save.muted = !!p.muted;
          Object.keys(save.cleared).forEach((k) => {
            if (save.cleared[k]) save.stars[k] = 1;
          });
        }
      }
    }
  } catch (e) {}

  function persistSave() {
    try {
      localStorage.setItem(STORE_KEY_V2, JSON.stringify(save));
    } catch (e) {}
  }

  SFX.setMuted(save.muted);
  btnMute.textContent = save.muted ? "🔇" : "🔊";
  chkPureMode.checked = save.pureMode;

  // Game state
  let mode = "campaign"; // campaign | endless
  let levelIdx = 0;
  let endlessWave = 1;
  let currentLevel = LEVELS[0];
  let cadenceId = "normal";
  let speedMul = 1;
  let paused = false;
  let selectedLane = 0;
  let highlightedLane = -1;
  let phase = "prep"; // prep | battle | won | lost
  let budgetTotal = 110;
  let budgetLeft = 110;
  let queue = [];
  const lastQueues = {};
  let dragFromIdx = -1;

  let spawnQueue = [];
  let spawnTimer = 0;
  let activeMonsters = [];
  let towers = [];
  let projectiles = [];
  let particles = [];
  let beams = [];
  let rings = [];
  let floatTexts = [];
  let smokeZones = [];
  let props = [];
  let portals = [];
  let castles = [];

  let breached = 0;
  let fallenCount = 0;
  let smokeCd = 0;
  let rageCd = 0;
  let rageActive = 0;
  let shieldCd = 0;
  let aimingSmoke = false;
  let animTime = 0;
  let screenShake = 0;
  let emberTimer = 0;

  const pointer = { x: -1000, y: -1000, inside: false };
  let hoveredTower = null;
  let pinnedTower = null;

  // Tech helpers
  function getTotalStars() {
    let sum = 0;
    for (let i = 0; i < LEVELS.length; i++) sum += save.stars[i] || 0;
    return sum;
  }

  function getActiveTechs() {
    const stars = getTotalStars();
    const active = {};
    let unlockedCount = 0;
    for (const t of TECHS) {
      const unlocked = stars >= t.stars;
      if (unlocked) unlockedCount++;
      active[t.id] = unlocked && !save.pureMode;
    }
    return { active, unlockedCount, stars };
  }

  function getEffectiveSmokeRadius() {
    return SKILLS.smoke.radius + (getActiveTechs().active.smokePlus ? 22 : 0);
  }

  function getEffectiveSmokeDur() {
    return SKILLS.smoke.dur + (getActiveTechs().active.smokePlus ? 0.8 : 0);
  }

  function getEffectiveSkillCd(id) {
    const base = SKILLS[id].cd;
    if ((id === "rage" || id === "shield") && getActiveTechs().active.cooldown) {
      return Math.max(4, base - 2.0);
    }
    return base;
  }

  function getQueueKey() {
    return mode === "endless" ? `endless_${endlessWave}` : `camp_${levelIdx}`;
  }

  // Geometry helpers
  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function distToLane(px, py, pts) {
    let min = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (d < min) min = d;
    }
    return min;
  }

  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function buildScenery(lv, seed) {
    portals = [];
    castles = [];
    const seenStart = new Set();
    const seenEnd = new Set();
    lv.lanes.forEach((ln) => {
      const s = ln.pts[0];
      const e = ln.pts[ln.pts.length - 1];
      const sk = `${s.x},${s.y}`;
      const ek = `${e.x},${e.y}`;
      if (!seenStart.has(sk)) {
        seenStart.add(sk);
        portals.push({ x: s.x, y: s.y });
      }
      if (!seenEnd.has(ek)) {
        seenEnd.add(ek);
        castles.push({ x: e.x, y: e.y });
      }
    });

    props = [];
    const rand = seededRandom((seed + 1) * 9173);
    for (let i = 0; i < 42; i++) {
      const x = 24 + rand() * (W - 48);
      const y = 24 + rand() * (H - 48);
      let blocked = false;
      for (const ln of lv.lanes) {
        if (distToLane(x, y, ln.pts) < 34) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const t of lv.towers) {
          if (Math.hypot(x - t.x, y - t.y) < 42) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const p of portals) {
          if (Math.hypot(x - p.x, y - p.y) < 46) blocked = true;
        }
        for (const c of castles) {
          if (Math.hypot(x - c.x, y - c.y) < 54) blocked = true;
        }
      }
      if (!blocked) {
        props.push({
          x,
          y,
          kind: rand() < 0.65 ? "tree" : "rock",
          r: 7 + rand() * 8,
          shade: rand()
        });
      }
    }
  }

  function updateTechBadges() {
    const { unlockedCount, stars } = getActiveTechs();
    const maxStars = LEVELS.length * 3;
    totalStarsEl.textContent = `★ ${stars} / ${maxStars}`;
    techStarCount.textContent = `★ ${stars} / ${maxStars}`;
    techBadge.textContent = save.pureMode ? "纯净" : `${unlockedCount}/${TECHS.length}`;
    smokeSub.textContent = `范围致盲塔 ${getEffectiveSmokeDur().toFixed(1)}s`;
    endlessBestPill.textContent = `🔥 最高 ${save.endlessBest} 波`;
  }

  function renderTechModal() {
    const { stars } = getActiveTechs();
    techList.innerHTML = "";
    TECHS.forEach((t) => {
      const unlocked = stars >= t.stars;
      const div = document.createElement("div");
      div.className = `tech-item ${unlocked ? "unlocked" : "locked"}`;
      const statusText = !unlocked
        ? `需 ★${t.stars}`
        : save.pureMode
        ? "已禁用"
        : "已生效";
      div.innerHTML = `
        <div class="tech-info">
          <h4>${t.icon} ${t.name}</h4>
          <p>${t.desc}</p>
        </div>
        <span class="tech-status ${unlocked && !save.pureMode ? "on" : "off"}">${statusText}</span>
      `;
      techList.appendChild(div);
    });
    updateTechBadges();
  }

  function populateSelect() {
    levelSelect.innerHTML = "";
    LEVELS.forEach((l, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      const st = save.stars[i] || 0;
      const starStr = st > 0 ? "★".repeat(st) + " " : "";
      const best = typeof save.bestLeft[i] === "number" ? ` (余${save.bestLeft[i]}💎)` : "";
      opt.textContent = starStr + l.name + best;
      levelSelect.appendChild(opt);
    });
    levelSelect.value = levelIdx;
    updateTechBadges();
  }

  function addUnitsToQueue(unitId, count) {
    if (phase !== "prep") return;
    const u = UNITS[unitId];
    let added = 0;
    for (let i = 0; i < count; i++) {
      if (budgetLeft >= u.cost) {
        budgetLeft -= u.cost;
        queue.push({ unitId: u.id, lane: selectedLane });
        added++;
      } else {
        break;
      }
    }
    if (added > 0) {
      SFX.recruit();
      renderLanes();
      renderQueue();
      updateHUD();
      refreshShopAffordability();
    }
  }

  function applyPreset(presetId) {
    if (phase !== "prep") return;
    const lv = currentLevel;
    queue = [];
    budgetLeft = budgetTotal;

    const lanesCount = lv.lanes.length;
    const plan =
      presetId === "tank"
        ? ["orc", "orc", "lich", "slime", "goblin", "goblin", "flame", "goblin"]
        : presetId === "rush"
        ? ["flame", "bat", "wraith", "goblin", "flame", "bat", "wraith", "goblin"]
        : ["sapper", "orc", "sapper", "slime", "slime", "goblin", "wraith", "goblin"];

    let step = 0;
    let safety = 0;
    while (safety < 60) {
      safety++;
      const uid = plan[step % plan.length];
      const u = UNITS[uid];
      const lane = lanesCount > 1 ? step % lanesCount : 0;
      if (budgetLeft >= u.cost) {
        budgetLeft -= u.cost;
        queue.push({ unitId: uid, lane });
        step++;
      } else {
        // Fill remaining budget with cheapest fitting unit
        const fallback = Object.values(UNITS)
          .filter((x) => x.cost <= budgetLeft)
          .sort((a, b) => b.cost - a.cost)[0];
        if (!fallback) break;
        budgetLeft -= fallback.cost;
        queue.push({ unitId: fallback.id, lane });
        step++;
      }
    }
    SFX.recruit();
    renderLanes();
    renderQueue();
    refreshShopAffordability();
    updateHUD();
  }

  function renderCadenceBtns() {
    cadenceBtns.innerHTML = "";
    Object.values(CADENCES).forEach((c) => {
      const b = document.createElement("button");
      b.className = "cadence-btn" + (c.id === cadenceId ? " active" : "");
      b.textContent = `${c.label} ${c.interval}s`;
      b.title = c.desc;
      b.disabled = phase !== "prep";
      b.addEventListener("click", () => {
        if (phase !== "prep") return;
        cadenceId = c.id;
        SFX.reorder();
        renderCadenceBtns();
      });
      cadenceBtns.appendChild(b);
    });
  }

  function renderUnitShop() {
    unitShop.innerHTML = "";
    Object.values(UNITS).forEach((u) => {
      const row = document.createElement("div");
      row.className = "unit-row";

      const btn = document.createElement("button");
      btn.className = "unit-card";
      btn.dataset.unitId = u.id;
      btn.innerHTML = `
        <div>
          <div class="name">${u.icon} ${u.name} <span class="unit-tag">${u.tag}</span></div>
          <div class="desc">${u.desc}</div>
        </div>
        <div class="cost-col">
          <div class="cost">${u.cost} 💎</div>
          <div class="mini-stat">HP ${u.hp} · 速${u.speed}</div>
        </div>
      `;
      btn.addEventListener("click", (e) => {
        addUnitsToQueue(u.id, e.shiftKey ? 3 : 1);
      });

      const multiBtn = document.createElement("button");
      multiBtn.className = "add-multi-btn";
      multiBtn.dataset.unitId = u.id;
      multiBtn.textContent = "+3";
      multiBtn.title = `一次招募 3 只${u.name}`;
      multiBtn.addEventListener("click", () => addUnitsToQueue(u.id, 3));

      row.appendChild(btn);
      row.appendChild(multiBtn);
      unitShop.appendChild(row);
    });
    refreshShopAffordability();
  }

  function refreshShopAffordability() {
    const cards = unitShop.querySelectorAll(".unit-card");
    const multis = unitShop.querySelectorAll(".add-multi-btn");
    const presets = document.querySelectorAll(".preset-btn");
    cards.forEach((c) => {
      const u = UNITS[c.dataset.unitId];
      c.disabled = phase !== "prep" || budgetLeft < u.cost;
    });
    multis.forEach((m) => {
      const u = UNITS[m.dataset.unitId];
      m.disabled = phase !== "prep" || budgetLeft < u.cost;
    });
    presets.forEach((p) => {
      p.disabled = phase !== "prep";
    });
  }

  function renderLanes() {
    const lv = currentLevel;
    const laneCounts = lv.lanes.map(() => 0);
    queue.forEach((it) => {
      if (it.lane < laneCounts.length) laneCounts[it.lane]++;
    });
    laneBtns.innerHTML = "";
    lv.lanes.forEach((ln, idx) => {
      const b = document.createElement("button");
      b.className = "lane-btn" + (idx === selectedLane ? " active" : "");
      b.textContent = laneCounts[idx] > 0 ? `${ln.name} (${laneCounts[idx]})` : ln.name;
      b.addEventListener("click", () => {
        selectedLane = idx;
        renderLanes();
      });
      laneBtns.appendChild(b);
    });
  }

  function renderQueue() {
    const lv = currentLevel;
    let totalHp = 0;
    queue.forEach((it) => {
      totalHp += UNITS[it.unitId].hp;
    });
    queueSummary.textContent = `总生命 ${totalHp} · 共 ${queue.length} 只 · 拖拽调序 / 点击移除`;

    const lastKey = getQueueKey();
    btnUndo.disabled = phase !== "prep" || queue.length === 0;
    btnClearQueue.disabled = phase !== "prep" || queue.length === 0;
    btnLoadLast.disabled = phase !== "prep" || !lastQueues[lastKey] || lastQueues[lastKey].length === 0;

    if (queue.length === 0) {
      queueList.innerHTML = '<span class="muted">点击上方兵种或战术模板编排波次…</span>';
      return;
    }
    queueList.innerHTML = "";
    queue.forEach((item, idx) => {
      const u = UNITS[item.unitId];
      const chip = document.createElement("span");
      chip.className = "queue-chip";
      chip.draggable = phase === "prep";
      chip.title = `#${idx + 1} ${u.name}（拖拽调整出场顺序，点击移除并退还 ${u.cost} 魔晶）`;
      const laneBadge = lv.lanes.length > 1 ? `<span class="chip-lane">${item.lane + 1}路</span>` : "";
      chip.innerHTML = `${u.icon}${laneBadge}`;

      chip.addEventListener("mouseenter", () => {
        highlightedLane = item.lane;
      });
      chip.addEventListener("mouseleave", () => {
        highlightedLane = -1;
      });

      chip.addEventListener("click", () => {
        if (phase !== "prep") return;
        budgetLeft += u.cost;
        queue.splice(idx, 1);
        highlightedLane = -1;
        SFX.remove();
        renderLanes();
        renderQueue();
        updateHUD();
        refreshShopAffordability();
      });

      chip.addEventListener("dragstart", (e) => {
        if (phase !== "prep") {
          e.preventDefault();
          return;
        }
        dragFromIdx = idx;
        chip.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      chip.addEventListener("dragover", (e) => {
        if (phase !== "prep" || dragFromIdx === -1) return;
        e.preventDefault();
        chip.classList.add("drag-over");
      });
      chip.addEventListener("dragleave", () => {
        chip.classList.remove("drag-over");
      });
      chip.addEventListener("drop", (e) => {
        e.preventDefault();
        chip.classList.remove("drag-over");
        if (phase !== "prep" || dragFromIdx === -1 || dragFromIdx === idx) return;
        const [moved] = queue.splice(dragFromIdx, 1);
        queue.splice(idx, 0, moved);
        dragFromIdx = -1;
        SFX.reorder();
        renderQueue();
      });
      chip.addEventListener("dragend", () => {
        dragFromIdx = -1;
        chip.classList.remove("dragging");
      });

      queueList.appendChild(chip);
    });
  }

  function loadCurrentLevel(restoreQueue) {
    const lv = mode === "endless" ? generateEndlessLevel(endlessWave) : LEVELS[levelIdx];
    currentLevel = lv;
    if (mode === "campaign") levelSelect.value = levelIdx;

    const { active } = getActiveTechs();
    budgetTotal = lv.budget + (active.budget ? 15 : 0);
    budgetLeft = budgetTotal;

    selectedLane = 0;
    highlightedLane = -1;
    phase = "prep";
    paused = false;
    queue = [];

    if (restoreQueue && Array.isArray(restoreQueue) && restoreQueue.length > 0) {
      for (const item of restoreQueue) {
        const u = UNITS[item.unitId];
        if (u && budgetLeft >= u.cost && item.lane < lv.lanes.length) {
          budgetLeft -= u.cost;
          queue.push({ unitId: item.unitId, lane: item.lane });
        }
      }
    }

    spawnQueue = [];
    activeMonsters = [];
    projectiles = [];
    particles = [];
    beams = [];
    rings = [];
    floatTexts = [];
    smokeZones = [];
    breached = 0;
    fallenCount = 0;
    smokeCd = 0;
    rageCd = 0;
    rageActive = 0;
    shieldCd = 0;
    aimingSmoke = false;
    screenShake = 0;
    hoveredTower = null;
    pinnedTower = null;
    towerTooltip.classList.add("hidden");

    const dreadMul = active.dread ? 1.1 : 1.0;
    towers = lv.towers.map((t) => {
      const base = TOWER_TYPES[t.type];
      const elite = !!t.elite;
      return {
        ...t,
        elite,
        spec: {
          ...base,
          dmg: Math.round(base.dmg * (elite ? 1.18 : 1)),
          range: Math.round(base.range * (elite ? 1.1 : 1)),
          cd: Number((base.cd * dreadMul).toFixed(2))
        },
        cd: 0,
        blindTimer: 0,
        stunReason: "",
        angle: Math.PI,
        recoil: 0,
        damageDealt: 0
      };
    });

    buildScenery(lv, mode === "endless" ? 100 + endlessWave : levelIdx);
    levelTip.textContent = lv.tip;
    overlay.classList.add("hidden");
    btnLaunch.disabled = false;
    btnPause.disabled = true;
    btnPause.textContent = "暂停";
    skillSmoke.disabled = true;
    skillRage.disabled = true;
    skillShield.disabled = true;
    skillSmoke.classList.remove("active-aim");

    btnEndless.classList.toggle("active", mode === "endless");
    btnEndless.textContent = mode === "endless" ? `♾️ 第 ${endlessWave} 波` : "♾️ 无尽试炼";
    levelSelect.classList.toggle("hidden", mode === "endless");
    endlessBestPill.classList.toggle("hidden", mode !== "endless" && save.endlessBest === 0);

    renderLanes();
    renderCadenceBtns();
    renderQueue();
    refreshShopAffordability();
    updateTechBadges();
    updateHUD();
  }

  function updateHUD() {
    const lv = currentLevel;
    hudBudget.textContent = `${budgetLeft} 💎`;
    hudBreach.textContent = `${breached} / ${lv.goal}`;
    hudQueueCount.textContent =
      phase === "prep" ? `${queue.length} 待出` : `${spawnQueue.length} / ${activeMonsters.length}`;
    hudPhase.textContent =
      phase === "prep"
        ? "备战配兵"
        : paused
        ? "已暂停"
        : phase === "battle"
        ? "激战中"
        : phase === "won"
        ? "大获全胜"
        : "攻势受挫";

    breachBarFill.style.width = `${Math.min(100, (breached / lv.goal) * 100)}%`;

    // Active buffs overlay
    const buffs = [];
    if (rageActive > 0) buffs.push(`<span class="buff-pill rage">🔥 狂暴 ${rageActive.toFixed(1)}s</span>`);
    const shieldedCount = activeMonsters.filter((m) => m.shield > 0).length;
    if (shieldedCount > 0) buffs.push(`<span class="buff-pill shield">🛡️ 护盾生效 (${shieldedCount})</span>`);
    buffBadges.innerHTML = buffs.join("");

    const rageCdMax = getEffectiveSkillCd("rage");
    const shieldCdMax = getEffectiveSkillCd("shield");
    smokeCdEl.textContent = smokeCd > 0 ? `${smokeCd.toFixed(1)}s` : aimingSmoke ? "点地图" : "就绪";
    rageCdEl.textContent = rageCd > 0 ? `${rageCd.toFixed(1)}s` : rageActive > 0 ? "狂暴!" : "就绪";
    shieldCdEl.textContent = shieldCd > 0 ? `${shieldCd.toFixed(1)}s` : "就绪";

    smokeFill.style.width = smokeCd > 0 ? `${(1 - smokeCd / SKILLS.smoke.cd) * 100}%` : "0%";
    rageFill.style.width = rageCd > 0 ? `${(1 - rageCd / rageCdMax) * 100}%` : "0%";
    shieldFill.style.width = shieldCd > 0 ? `${(1 - shieldCd / shieldCdMax) * 100}%` : "0%";

    if (phase === "battle") {
      skillSmoke.disabled = smokeCd > 0;
      skillRage.disabled = rageCd > 0;
      skillShield.disabled = shieldCd > 0;
    } else {
      skillSmoke.disabled = true;
      skillRage.disabled = true;
      skillShield.disabled = true;
    }
    btnLaunch.disabled = phase !== "prep" || queue.length === 0;
  }

  // VFX spawners
  function spawnParticles(x, y, color, count, speedMax, size) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * (speedMax || 90);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.28 + Math.random() * 0.32,
        maxLife: 0.6,
        r: (size || 3) * (0.6 + Math.random() * 0.7),
        color
      });
    }
  }

  function addRing(x, y, maxR, color, dur) {
    rings.push({ x, y, r: 6, maxR, color, life: dur || 0.35, maxLife: dur || 0.35 });
  }

  function addFloatText(x, y, text, color) {
    floatTexts.push({ x, y, text, color: color || "#fff", life: 0.85, maxLife: 0.85 });
  }

  function spawnMonster(unitId, laneIdx, customPos, customPtIdx, mini) {
    const lv = currentLevel;
    const lane = lv.lanes[laneIdx] || lv.lanes[0];
    const u = UNITS[unitId];
    const { active } = getActiveTechs();
    const speedBonus = active.boots ? 1.1 : 1.0;
    const jitterY = customPos ? 0 : (Math.random() - 0.5) * 8;
    activeMonsters.push({
      unitId,
      laneIdx,
      pts: lane.pts,
      ptIdx: customPtIdx || 1,
      x: customPos ? customPos.x : lane.pts[0].x,
      y: customPos ? customPos.y : lane.pts[0].y + jitterY,
      hp: mini ? 42 : u.hp,
      maxHp: mini ? 42 : u.hp,
      shield: 0,
      shieldTimer: 0,
      armor: mini ? 0 : u.armor || 0,
      evade: mini ? 0 : u.evade || 0,
      speed: (mini ? 88 : u.speed) * speedBonus,
      r: mini ? 7 : u.r,
      color: u.color,
      accent: u.accent,
      immuneSlow: !!u.immuneSlow,
      healer: !!u.healer && !mini,
      split: !!u.split && !mini,
      phaseStealth: !!u.phaseStealth && !mini,
      phaseDur: u.phaseDur || 0,
      phaseTimer: 0,
      phaseUsed: false,
      stunOnDeath: !!u.stunOnDeath && !mini,
      stunRadius: u.stunRadius || 0,
      stunDur: u.stunDur || 0,
      mini: !!mini,
      slowTimer: 0,
      healTimer: 1.0,
      hitFlash: 0,
      wobble: Math.random() * Math.PI * 2
    });
  }

  function damageMonster(m, rawDmg, sourceTower, isSingleTarget) {
    if (!m || m.hp <= 0) return;
    if (m.phaseTimer > 0) return; // untargetable & phased
    if (isSingleTarget && m.evade > 0 && Math.random() < m.evade) {
      addFloatText(m.x, m.y - m.r - 6, "闪避!", "#c4b5fd");
      return;
    }
    let dmg = rawDmg * (1 - (m.armor || 0));
    if (rageActive > 0) dmg *= 0.75;
    if (m.shield > 0) {
      const absorbed = Math.min(m.shield, dmg);
      m.shield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      m.hp -= dmg;
      m.hitFlash = 0.12;
      if (sourceTower) sourceTower.damageDealt += dmg;

      // Wraith phase-stealth trigger below 55% HP
      if (m.phaseStealth && !m.phaseUsed && m.hp > 0 && m.hp <= m.maxHp * 0.55) {
        m.phaseUsed = true;
        m.phaseTimer = m.phaseDur;
        addRing(m.x, m.y, 26, "#a5b4fc", 0.32);
        spawnParticles(m.x, m.y, "#e2e8f0", 8, 70, 2.5);
        addFloatText(m.x, m.y - m.r - 8, "潜行!", "#c7d2fe");
        SFX.phase();
      }
    }
  }

  function update(dt) {
    animTime += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 18);

    // Ambient portal embers
    emberTimer -= dt;
    if (emberTimer <= 0) {
      emberTimer = 0.28;
      for (const p of portals) {
        particles.push({
          x: p.x + (Math.random() - 0.5) * 20,
          y: p.y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 16,
          vy: -14 - Math.random() * 18,
          life: 0.7,
          maxLife: 0.7,
          r: 2,
          color: "#d8b4fe"
        });
      }
    }

    const vdt = paused ? 0 : dt * (phase === "battle" ? speedMul : 1);
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * vdt;
      pt.y += pt.vy * vdt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= vdt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= vdt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= vdt;
      const p = 1 - Math.max(0, rg.life / rg.maxLife);
      rg.r = 6 + (rg.maxR - 6) * p;
      if (rg.life <= 0) rings.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y -= 24 * vdt;
      ft.life -= vdt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
    for (let i = smokeZones.length - 1; i >= 0; i--) {
      smokeZones[i].life -= vdt;
      if (smokeZones[i].life <= 0) smokeZones.splice(i, 1);
    }

    if (phase !== "battle" || paused) return;
    const sdt = dt * speedMul;

    if (smokeCd > 0) smokeCd = Math.max(0, smokeCd - sdt);
    if (rageCd > 0) rageCd = Math.max(0, rageCd - sdt);
    if (rageActive > 0) rageActive = Math.max(0, rageActive - sdt);
    if (shieldCd > 0) shieldCd = Math.max(0, shieldCd - sdt);

    // Spawn queue with selected cadence
    if (spawnQueue.length > 0) {
      spawnTimer -= sdt;
      if (spawnTimer <= 0) {
        const next = spawnQueue.shift();
        spawnMonster(next.unitId, next.lane);
        spawnTimer = CADENCES[cadenceId].interval;
      }
    }

    // Monsters move & heal
    for (let i = activeMonsters.length - 1; i >= 0; i--) {
      const m = activeMonsters[i];
      if (m.slowTimer > 0) m.slowTimer -= sdt;
      if (m.hitFlash > 0) m.hitFlash -= sdt;
      if (m.phaseTimer > 0) m.phaseTimer = Math.max(0, m.phaseTimer - sdt);
      if (m.shieldTimer > 0) {
        m.shieldTimer -= sdt;
        if (m.shieldTimer <= 0) m.shield = 0;
      }

      if (m.healer) {
        m.healTimer -= sdt;
        if (m.healTimer <= 0) {
          m.healTimer = 1.15;
          let healedAny = false;
          for (const ally of activeMonsters) {
            if (ally.hp < ally.maxHp && Math.hypot(ally.x - m.x, ally.y - m.y) < 92) {
              ally.hp = Math.min(ally.maxHp, ally.hp + 20);
              healedAny = true;
            }
          }
          if (healedAny) {
            addRing(m.x, m.y, 92, "rgba(74, 222, 128, 0.7)", 0.42);
            addFloatText(m.x, m.y - 16, "+20", "#4ade80");
            SFX.heal();
          }
        }
      }

      const target = m.pts[m.ptIdx];
      const dx = target.x - m.x;
      const dy = target.y - m.y;
      const dist = Math.hypot(dx, dy);
      let spd = m.speed;
      if (m.slowTimer > 0 && !m.immuneSlow) spd *= 0.48;
      if (m.phaseTimer > 0) spd *= 1.15;
      if (rageActive > 0) spd *= 1.5;

      if (dist <= spd * sdt + 2) {
        m.x = target.x;
        m.y = target.y;
        m.ptIdx++;
        if (m.ptIdx >= m.pts.length) {
          breached++;
          screenShake = Math.max(screenShake, 3);
          addRing(m.x, m.y, 44, "#38bdf8", 0.35);
          addFloatText(m.x, m.y - 22, "突破!", "#fde047");
          spawnParticles(m.x, m.y, "#38bdf8", 10, 110, 3);
          SFX.breach();
          activeMonsters.splice(i, 1);
          continue;
        }
      } else {
        m.x += (dx / dist) * spd * sdt;
        m.y += (dy / dist) * spd * sdt;
      }
    }

    // Towers fire
    for (const t of towers) {
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - sdt * 4);
      if (t.blindTimer > 0) {
        t.blindTimer = Math.max(0, t.blindTimer - sdt);
        continue;
      }
      if (t.cd > 0) {
        t.cd -= sdt;
        continue;
      }

      let best = null;
      let bestProgress = -1;
      for (const m of activeMonsters) {
        if (m.phaseTimer > 0) continue; // Cannot target phased Wraiths
        if (Math.hypot(m.x - t.x, m.y - t.y) <= t.spec.range) {
          const prog = m.ptIdx * 1000 + m.x;
          if (prog > bestProgress) {
            bestProgress = prog;
            best = m;
          }
        }
      }

      if (best) {
        t.cd = t.spec.cd;
        t.angle = Math.atan2(best.y - t.y, best.x - t.x);
        t.recoil = 1;

        if (t.type === "laser") {
          damageMonster(best, t.spec.dmg, t, true);
          beams.push({
            kind: "laser",
            pts: [{ x: t.x, y: t.y }, { x: best.x, y: best.y }],
            color: t.spec.color,
            life: 0.16,
            maxLife: 0.16
          });
          spawnParticles(best.x, best.y, t.spec.color, 5, 70, 2.5);
          SFX.laser();
        } else if (t.type === "tesla") {
          const chainPts = [{ x: t.x, y: t.y }];
          const hitSet = new Set();
          let curr = best;
          for (let c = 0; c < t.spec.chain && curr; c++) {
            hitSet.add(curr);
            chainPts.push({ x: curr.x, y: curr.y });
            damageMonster(curr, t.spec.dmg * (c === 0 ? 1 : 0.85), t, false);
            spawnParticles(curr.x, curr.y, t.spec.color, 4, 65, 2);
            let nextTarget = null;
            let bestD = 105;
            for (const cand of activeMonsters) {
              if (hitSet.has(cand) || cand.hp <= 0 || cand.phaseTimer > 0) continue;
              const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
              if (d < bestD) {
                bestD = d;
                nextTarget = cand;
              }
            }
            curr = nextTarget;
          }
          beams.push({ kind: "tesla", pts: chainPts, color: t.spec.color, life: 0.18, maxLife: 0.18 });
          SFX.tesla();
        } else {
          projectiles.push({
            x: t.x + Math.cos(t.angle) * 14,
            y: t.y + Math.sin(t.angle) * 14,
            tx: best.x,
            ty: best.y,
            angle: t.angle,
            target: best,
            sourceTower: t,
            kind: t.type,
            speed: t.type === "cannon" ? 290 : 400,
            dmg: t.spec.dmg,
            splash: t.spec.splash,
            slow: t.spec.slow,
            color: t.spec.color
          });
          if (t.type === "arrow") SFX.arrow();
          else if (t.type === "frost") SFX.frost();
          else if (t.type === "cannon") SFX.cannon();
        }
      }
    }

    // Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (p.target && activeMonsters.includes(p.target) && p.target.phaseTimer <= 0) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      p.angle = Math.atan2(dy, dx);

      if (p.kind === "cannon" && Math.random() < 0.45) {
        particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 14,
          life: 0.25,
          maxLife: 0.25,
          r: 2.8,
          color: "rgba(148, 163, 184, 0.7)"
        });
      }

      if (d <= p.speed * sdt + 6) {
        if (p.splash > 0) {
          for (const m of activeMonsters) {
            if (Math.hypot(m.x - p.tx, m.y - p.ty) <= p.splash) {
              damageMonster(m, p.dmg, p.sourceTower, false);
              if (p.slow > 0 && !m.immuneSlow && m.phaseTimer <= 0) m.slowTimer = 2.0;
            }
          }
          addRing(
            p.tx,
            p.ty,
            p.splash,
            p.kind === "frost" ? "rgba(56, 189, 248, 0.75)" : "rgba(248, 113, 113, 0.85)",
            0.3
          );
          spawnParticles(p.tx, p.ty, p.color, p.kind === "cannon" ? 12 : 7, p.kind === "cannon" ? 115 : 70, 3);
          if (p.kind === "cannon") screenShake = Math.max(screenShake, 4.5);
        } else if (p.target && activeMonsters.includes(p.target)) {
          damageMonster(p.target, p.dmg, p.sourceTower, true);
          spawnParticles(p.tx, p.ty, p.color, 4, 55, 2);
        }
        projectiles.splice(i, 1);
      } else {
        p.x += (dx / d) * p.speed * sdt;
        p.y += (dy / d) * p.speed * sdt;
      }
    }

    // Deaths, Splits & Sapper Stuns
    for (let i = activeMonsters.length - 1; i >= 0; i--) {
      const m = activeMonsters[i];
      if (m.hp <= 0) {
        fallenCount++;
        spawnParticles(m.x, m.y, m.color, 9, 95, 3);
        if (m.split) {
          spawnMonster("slime", m.laneIdx, { x: m.x - 8, y: m.y - 6 }, m.ptIdx, true);
          spawnMonster("slime", m.laneIdx, { x: m.x + 8, y: m.y + 6 }, m.ptIdx, true);
          addFloatText(m.x, m.y - 10, "分裂!", "#38bdf8");
          SFX.split();
        }
        if (m.stunOnDeath) {
          let stunned = 0;
          for (const t of towers) {
            if (Math.hypot(t.x - m.x, t.y - m.y) <= m.stunRadius) {
              t.blindTimer = Math.max(t.blindTimer, m.stunDur);
              t.stunReason = "瘫痪";
              stunned++;
            }
          }
          addRing(m.x, m.y, m.stunRadius, "#fb923c", 0.42);
          spawnParticles(m.x, m.y, "#facc15", 18, 150, 3.8);
          screenShake = Math.max(screenShake, 7);
          addFloatText(m.x, m.y - 14, stunned > 0 ? `瘫痪 ${stunned} 塔!` : "自爆!", "#fb923c");
          SFX.sapper();
        }
        activeMonsters.splice(i, 1);
      }
    }

    // Win / Lose check
    const lv = currentLevel;
    if (breached >= lv.goal) {
      finishBattle(true);
    } else if (spawnQueue.length === 0 && activeMonsters.length === 0) {
      finishBattle(false);
    }

    updateHUD();
  }

  function finishBattle(won) {
    const lv = currentLevel;
    phase = won ? "won" : "lost";
    btnPause.disabled = true;
    aimingSmoke = false;
    skillSmoke.classList.remove("active-aim");

    let topTower = towers[0];
    for (const t of towers) {
      if (t.damageDealt > (topTower ? topTower.damageDealt : -1)) topTower = t;
    }
    const threatLabel =
      topTower && topTower.damageDealt > 0
        ? `${topTower.elite ? "👑" : ""}${topTower.spec.name} (${Math.round(topTower.damageDealt)}伤)`
        : "无";

    if (won) {
      // Confetti celebration at castle
      const c = castles[0] || { x: 708, y: 230 };
      ["#facc15", "#4ade80", "#38bdf8", "#f472b6", "#c084fc"].forEach((col) => {
        spawnParticles(c.x, c.y, col, 7, 155, 3.5);
      });
      SFX.win();

      if (mode === "endless") {
        if (endlessWave > save.endlessBest) {
          save.endlessBest = endlessWave;
          persistSave();
          updateTechBadges();
        }
        modalStars.innerHTML = `<span class="star-on">♾️ 第 ${endlessWave} 波攻陷</span>`;
        modalTitle.textContent = `无尽试炼 · 连胜 ${endlessWave} 波！`;
        modalDesc.textContent = `历史最高纪录：第 ${save.endlessBest} 波。准备迎战下一波更强防线！`;
        btnModalNext.textContent = `挑战第 ${endlessWave + 1} 波`;
        btnModalNext.style.display = "inline-block";
      } else {
        let stars = 1;
        if (budgetLeft >= Math.floor(budgetTotal * 0.24)) stars = 3;
        else if (budgetLeft >= Math.floor(budgetTotal * 0.12) || breached >= lv.goal + 2) stars = 2;

        save.cleared[levelIdx] = true;
        if ((save.stars[levelIdx] || 0) < stars) save.stars[levelIdx] = stars;
        if (typeof save.bestLeft[levelIdx] !== "number" || budgetLeft > save.bestLeft[levelIdx]) {
          save.bestLeft[levelIdx] = budgetLeft;
        }
        persistSave();
        populateSelect();

        modalStars.innerHTML = `<span class="star-on">${"★".repeat(stars)}</span><span class="star-off">${"★".repeat(
          3 - stars
        )}</span>`;
        modalTitle.textContent = `攻陷 ${lv.name}！`;
        const nextStarHint =
          stars < 3
            ? `保留 ≥ ${Math.floor(budgetTotal * 0.24)} 魔晶可拿满 3 星！`
            : "完美后勤调度，已达成三星评级！";
        modalDesc.textContent = `成功突破 ${breached} 只魔王军！${nextStarHint}`;
        btnModalNext.textContent = "下一关";
        btnModalNext.style.display = levelIdx < LEVELS.length - 1 ? "inline-block" : "none";
      }
    } else {
      SFX.lose();
      modalStars.innerHTML = mode === "endless" ? `<span class="star-off">止步第 ${endlessWave} 波</span>` : `<span class="star-off">★★★</span>`;
      modalTitle.textContent = "攻势受挫";
      modalDesc.textContent = `本次突破了 ${breached} / ${lv.goal} 只。点击「微调上次配兵」可保留原阵型直接拖拽顺序、换间隔或增减兵力！`;
      btnModalNext.style.display = "none";
    }

    modalStats.innerHTML = `
      <div class="m-stat"><span>剩余魔晶</span><strong>${budgetLeft} 💎</strong></div>
      <div class="m-stat"><span>突破 / 阵亡</span><strong>${breached} / ${fallenCount}</strong></div>
      <div class="m-stat"><span>敌方最大威胁</span><strong>${threatLabel}</strong></div>
    `;
    overlay.classList.remove("hidden");
  }

  // Drawing routines
  function drawBackground(lv) {
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.65);
    grad.addColorStop(0, "#2d3924");
    grad.addColorStop(1, "#1c2417");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (const pr of props) {
      ctx.save();
      if (pr.kind === "tree") {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath();
        ctx.ellipse(pr.x + 2, pr.y + 4, pr.r, pr.r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pr.shade > 0.5 ? "#22331c" : "#293d22";
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(116, 175, 92, 0.22)";
        ctx.beginPath();
        ctx.arc(pr.x - pr.r * 0.28, pr.y - pr.r * 0.28, pr.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#3a3832";
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y, pr.r * 0.9, pr.r * 0.65, pr.shade, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.ellipse(pr.x - 2, pr.y - 2, pr.r * 0.45, pr.r * 0.3, pr.shade, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    lv.lanes.forEach((ln, idx) => {
      const isHighlighted = idx === highlightedLane;
      const isSelected = (idx === selectedLane && phase === "prep") || isHighlighted;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = isHighlighted ? "#facc15" : isSelected ? "#9b7b4c" : "#3a2f22";
      ctx.lineWidth = 40;
      ctx.beginPath();
      ctx.moveTo(ln.pts[0].x, ln.pts[0].y);
      for (let i = 1; i < ln.pts.length; i++) ctx.lineTo(ln.pts[i].x, ln.pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = isSelected ? "#695439" : "#4b3d2c";
      ctx.lineWidth = 32;
      ctx.stroke();

      ctx.strokeStyle = isHighlighted
        ? "rgba(250, 204, 21, 0.9)"
        : isSelected
        ? "rgba(242, 184, 75, 0.68)"
        : "rgba(242, 184, 75, 0.22)";
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -animTime * (isSelected ? 44 : 18);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPortalsAndCastles(lv) {
    for (const p of portals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      glow.addColorStop(0, "rgba(192, 132, 252, 0.85)");
      glow.addColorStop(0.6, "rgba(147, 51, 234, 0.45)");
      glow.addColorStop(1, "rgba(147, 51, 234, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(animTime * 1.4);
      ctx.strokeStyle = "#d8b4fe";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-animTime * 1.4);

      ctx.fillStyle = "#581c87";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f5d0fe";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("魔门", 0, 0.5);
      ctx.restore();
    }

    const breachRatio = Math.min(1, breached / lv.goal);
    for (const c of castles) {
      ctx.save();
      ctx.translate(c.x, c.y);

      // Flickering castle braziers
      const flick = 5 + Math.sin(animTime * 14) * 1.2;
      [-26, 26].forEach((oy) => {
        ctx.fillStyle = "rgba(251, 146, 60, 0.3)";
        ctx.beginPath();
        ctx.arc(-14, oy, flick * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(-14, oy, flick * 0.6, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();

      if (breachRatio > 0) {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * breachRatio);
        ctx.stroke();
      }

      ctx.fillStyle = "#cbd5e1";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("主城", 0, 0.5);
      ctx.restore();
    }
  }

  function drawTowers() {
    const smokeR = getEffectiveSmokeRadius();
    for (const t of towers) {
      const isInspected = hoveredTower === t || pinnedTower === t;
      const inSmokePreview = aimingSmoke && pointer.inside && Math.hypot(t.x - pointer.x, t.y - pointer.y) <= smokeR;

      ctx.save();
      if (isInspected || inSmokePreview || phase === "prep") {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.spec.range, 0, Math.PI * 2);
        ctx.fillStyle = isInspected ? "rgba(242, 184, 75, 0.1)" : "rgba(255,255,255,0.024)";
        ctx.fill();
        ctx.strokeStyle = inSmokePreview
          ? "rgba(96, 165, 250, 0.85)"
          : isInspected
          ? "rgba(242, 184, 75, 0.78)"
          : "rgba(255,255,255,0.1)";
        ctx.lineWidth = isInspected || inSmokePreview ? 1.8 : 1;
        ctx.stroke();
      }

      ctx.translate(t.x, t.y);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 5, 19, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elite golden halo
      if (t.elite) {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = t.blindTimer > 0 ? "#475569" : t.spec.dark;
      ctx.strokeStyle = isInspected ? "#fde047" : t.elite ? "#facc15" : "#16110c";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.rotate(t.angle);
      const kick = -t.recoil * 3.5;
      if (t.type === "arrow") {
        ctx.strokeStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(kick - 4, -9);
        ctx.lineTo(kick + 8, 0);
        ctx.lineTo(kick - 4, 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(kick - 7, 0);
        ctx.lineTo(kick + 12, 0);
        ctx.stroke();
      } else if (t.type === "cannon") {
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(kick - 5, -5.5, 20, 11);
        ctx.fillStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.fillRect(kick + 10, -4.5, 5, 9);
      } else if (t.type === "frost") {
        ctx.fillStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + animTime * 0.7;
          const r = k % 2 === 0 ? 11 : 6;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else if (t.type === "laser") {
        ctx.fillStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.beginPath();
        ctx.moveTo(13 + kick, 0);
        ctx.lineTo(-6, -8);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
      } else if (t.type === "tesla") {
        ctx.strokeStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = t.blindTimer > 0 ? "#cbd5e1" : "#99f6e4";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5 + Math.sin(animTime * 9) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (t.elite) {
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("👑", 0, -18);
      }

      ctx.fillStyle = "rgba(18, 13, 9, 0.85)";
      ctx.fillRect(-16, 14, 32, 13);
      ctx.fillStyle = t.blindTimer > 0 ? "#93c5fd" : "#f5ead6";
      ctx.font = "bold 9.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lbl = t.blindTimer > 0 ? `${t.stunReason || "致盲"}` : t.spec.short;
      ctx.fillText(lbl, 0, 20.5);

      if (t.blindTimer > 0) {
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t.blindTimer / getEffectiveSmokeDur()));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawMonsters() {
    for (const m of activeMonsters) {
      const bob = Math.sin(animTime * 11 + m.wobble) * 1.8;
      ctx.save();
      ctx.translate(m.x, m.y + bob);
      if (m.phaseTimer > 0) ctx.globalAlpha = 0.36;

      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      ctx.ellipse(0, m.r * 0.85 - bob, m.r * 0.9, m.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      if (rageActive > 0) {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, m.r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      const fill = m.hitFlash > 0 ? "#ffffff" : m.color;
      ctx.fillStyle = fill;
      ctx.strokeStyle = m.slowTimer > 0 && !m.immuneSlow ? "#38bdf8" : "#17110c";
      ctx.lineWidth = 2;

      if (m.unitId === "orc") {
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(m.r * 0.25, -m.r * 0.65, 5, m.r * 1.3);
        ctx.strokeRect(m.r * 0.25, -m.r * 0.65, 5, m.r * 1.3);
      } else if (m.unitId === "bat") {
        const flap = Math.sin(animTime * 22 + m.wobble) * 5;
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(-m.r - 4, -5 + flap);
        ctx.lineTo(-4, 4);
        ctx.lineTo(0, 6);
        ctx.lineTo(4, 4);
        ctx.lineTo(m.r + 4, -5 + flap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (m.unitId === "flame") {
        ctx.beginPath();
        ctx.moveTo(0, -m.r - 4);
        ctx.quadraticCurveTo(m.r + 2, -2, 0, m.r);
        ctx.quadraticCurveTo(-m.r - 2, -2, 0, -m.r - 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(0, 1, m.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.unitId === "wraith") {
        ctx.beginPath();
        ctx.arc(0, -2, m.r * 0.85, Math.PI, 0);
        ctx.lineTo(m.r * 0.85, m.r * 0.8);
        ctx.lineTo(m.r * 0.25, m.r * 0.45);
        ctx.lineTo(-m.r * 0.25, m.r * 0.85);
        ctx.lineTo(-m.r * 0.85, m.r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#6366f1";
        ctx.beginPath();
        ctx.arc(-3, -2, 1.8, 0, Math.PI * 2);
        ctx.arc(3, -2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.unitId === "sapper") {
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(3, -3, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(6, -8, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.unitId === "lich") {
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (m.unitId === "slime") {
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.beginPath();
          ctx.arc(-m.r * 0.3, -m.r * 0.3, m.r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (m.shield > 0) {
        ctx.strokeStyle = "#c084fc";
        ctx.fillStyle = "rgba(168, 85, 247, 0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, m.r + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      const bw = Math.max(18, m.r * 2.2);
      const ratio = Math.max(0, m.hp / m.maxHp);
      const barY = -m.r - 9;
      ctx.fillStyle = "rgba(15, 12, 10, 0.85)";
      ctx.fillRect(-bw / 2, barY, bw, 4);
      ctx.fillStyle = ratio > 0.45 ? "#4ade80" : ratio > 0.22 ? "#facc15" : "#f87171";
      ctx.fillRect(-bw / 2, barY, bw * ratio, 4);
      if (m.shield > 0) {
        const sRatio = Math.min(1, m.shield / SKILLS.shield.amount);
        ctx.fillStyle = "#c084fc";
        ctx.fillRect(-bw / 2, barY - 2.5, bw * sRatio, 2);
      }

      ctx.restore();
    }
  }

  function drawVFX() {
    for (const sz of smokeZones) {
      const alpha = Math.min(1, sz.life / 0.8) * 0.42;
      ctx.save();
      const g = ctx.createRadialGradient(sz.x, sz.y, 12, sz.x, sz.y, sz.r);
      g.addColorStop(0, `rgba(148, 163, 184, ${alpha})`);
      g.addColorStop(0.75, `rgba(100, 116, 139, ${alpha * 0.7})`);
      g.addColorStop(1, "rgba(71, 85, 105, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sz.x, sz.y, sz.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const rg of rings) {
      const alpha = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.kind === "laser" ? 3.5 : 2.6;
      ctx.beginPath();
      if (b.kind === "tesla") {
        ctx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let i = 1; i < b.pts.length; i++) {
          const prev = b.pts[i - 1];
          const cur = b.pts[i];
          const mx = (prev.x + cur.x) / 2 + (Math.random() - 0.5) * 14;
          const my = (prev.y + cur.y) / 2 + (Math.random() - 0.5) * 14;
          ctx.lineTo(mx, my);
          ctx.lineTo(cur.x, cur.y);
        }
      } else {
        ctx.moveTo(b.pts[0].x, b.pts[0].y);
        ctx.lineTo(b.pts[1].x, b.pts[1].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Directional projectiles
    for (const p of projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle || 0);
      if (p.kind === "arrow") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(6, 0);
        ctx.lineTo(2, -3);
        ctx.moveTo(6, 0);
        ctx.lineTo(2, 3);
        ctx.stroke();
      } else if (p.kind === "cannon") {
        ctx.fillStyle = "#1f2937";
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(0, 4);
        ctx.lineTo(-6, 0);
        ctx.lineTo(0, -4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (aimingSmoke && phase === "battle" && pointer.inside) {
      const smokeR = getEffectiveSmokeRadius();
      ctx.save();
      ctx.fillStyle = "rgba(96, 165, 250, 0.14)";
      ctx.strokeStyle = "#60a5fa";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, smokeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw() {
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    drawBackground(currentLevel);
    drawPortalsAndCastles(currentLevel);
    drawTowers();
    drawMonsters();
    drawVFX();
    ctx.restore();
  }

  let last = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Tooltip & Pointer interactions
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
      relX: e.clientX - rect.left,
      relY: e.clientY - rect.top,
      boxW: rect.width,
      boxH: rect.height
    };
  }

  function showTowerTooltip(found, relX, relY, boxW, boxH) {
    if (!found || aimingSmoke) {
      towerTooltip.classList.add("hidden");
      return;
    }
    const sp = found.spec;
    const dps = (sp.dmg / sp.cd).toFixed(1);
    const dmgLine = found.damageDealt > 0 ? `<span>累计伤害 ${Math.round(found.damageDealt)}</span>` : "";
    towerTooltip.innerHTML = `
      <div class="tt-head">
        <span>${sp.name} ${found.elite ? '<span class="tt-elite">👑 精英</span>' : ""}</span>
        <span>DPS ${dps}</span>
      </div>
      <div class="tt-stats">
        <span>伤害 ${sp.dmg}</span>
        <span>射程 ${sp.range}</span>
        <span>间隔 ${sp.cd}s</span>
        ${sp.splash ? `<span>溅射 ${sp.splash}</span>` : ""}
        ${sp.chain ? `<span>连锁 ${sp.chain}目标</span>` : ""}
        ${dmgLine}
      </div>
      <div class="tt-desc">${sp.desc}</div>
    `;
    towerTooltip.classList.remove("hidden");
    const tipW = towerTooltip.offsetWidth || 235;
    const tipH = towerTooltip.offsetHeight || 100;
    let left = relX + 16;
    let top = relY - 12;
    if (left + tipW > boxW - 8) left = relX - tipW - 16;
    if (top + tipH > boxH - 8) top = boxH - tipH - 8;
    if (top < 8) top = 8;
    towerTooltip.style.left = `${Math.max(8, left)}px`;
    towerTooltip.style.top = `${top}px`;
  }

  canvas.addEventListener("pointermove", (e) => {
    const c = getCanvasCoords(e);
    pointer.x = c.x;
    pointer.y = c.y;
    pointer.inside = true;
    const found = towers.find((t) => Math.hypot(t.x - c.x, t.y - c.y) < 24);
    hoveredTower = found || null;
    if (found) showTowerTooltip(found, c.relX, c.relY, c.boxW, c.boxH);
    else if (!pinnedTower) towerTooltip.classList.add("hidden");
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.inside = false;
    hoveredTower = null;
    if (!pinnedTower) towerTooltip.classList.add("hidden");
  });

  canvas.addEventListener("pointerdown", (e) => {
    const c = getCanvasCoords(e);
    pointer.x = c.x;
    pointer.y = c.y;
    pointer.inside = true;

    if (aimingSmoke && phase === "battle") {
      const smokeR = getEffectiveSmokeRadius();
      const smokeDur = getEffectiveSmokeDur();
      let hitCount = 0;
      for (const t of towers) {
        if (Math.hypot(t.x - c.x, t.y - c.y) <= smokeR) {
          t.blindTimer = Math.max(t.blindTimer, smokeDur);
          t.stunReason = "致盲";
          hitCount++;
        }
      }
      smokeZones.push({ x: c.x, y: c.y, r: smokeR, life: smokeDur });
      spawnParticles(c.x, c.y, "#cbd5e1", 16, 85, 5);
      addFloatText(c.x, c.y - 10, hitCount > 0 ? `致盲 ${hitCount} 塔!` : "烟雾覆盖", "#93c5fd");
      smokeCd = SKILLS.smoke.cd;
      aimingSmoke = false;
      skillSmoke.classList.remove("active-aim");
      SFX.smoke();
      updateHUD();
      return;
    }

    // Tap/click tower to pin/unpin inspection (great for mobile)
    const hitTower = towers.find((t) => Math.hypot(t.x - c.x, t.y - c.y) < 24);
    if (hitTower) {
      if (pinnedTower === hitTower) {
        pinnedTower = null;
        towerTooltip.classList.add("hidden");
      } else {
        pinnedTower = hitTower;
        showTowerTooltip(hitTower, c.relX, c.relY, c.boxW, c.boxH);
      }
      return;
    } else if (pinnedTower) {
      pinnedTower = null;
      towerTooltip.classList.add("hidden");
    }

    // Click road during prep to switch lane
    if (phase === "prep" && currentLevel.lanes.length > 1) {
      let bestIdx = -1;
      let bestDist = 26;
      currentLevel.lanes.forEach((ln, idx) => {
        const d = distToLane(c.x, c.y, ln.pts);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1 && bestIdx !== selectedLane) {
        selectedLane = bestIdx;
        renderLanes();
        SFX.recruit();
      }
    }
  });

  // Preset buttons
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
  });

  // Mode & Tech modal
  btnEndless.addEventListener("click", () => {
    mode = mode === "campaign" ? "endless" : "campaign";
    if (mode === "endless") endlessWave = 1;
    SFX.tech();
    loadCurrentLevel();
  });

  btnTech.addEventListener("click", () => {
    renderTechModal();
    techOverlay.classList.remove("hidden");
  });

  btnCloseTech.addEventListener("click", () => {
    techOverlay.classList.add("hidden");
  });

  techOverlay.addEventListener("click", (e) => {
    if (e.target === techOverlay) techOverlay.classList.add("hidden");
  });

  chkPureMode.addEventListener("change", () => {
    save.pureMode = chkPureMode.checked;
    persistSave();
    SFX.tech();
    renderTechModal();
    if (phase === "prep") loadCurrentLevel(queue.slice());
  });

  // Battle & Queue controls
  btnLaunch.addEventListener("click", () => {
    if (phase !== "prep" || queue.length === 0) return;
    lastQueues[getQueueKey()] = queue.map((it) => ({ ...it }));
    phase = "battle";
    paused = false;
    highlightedLane = -1;
    spawnQueue = queue.slice();
    spawnTimer = 0.05;
    btnLaunch.disabled = true;
    btnPause.disabled = false;
    btnPause.textContent = "暂停";
    renderCadenceBtns();
    refreshShopAffordability();
    renderQueue();
    SFX.horn();
    updateHUD();
  });

  btnPause.addEventListener("click", () => {
    if (phase !== "battle") return;
    paused = !paused;
    btnPause.textContent = paused ? "继续" : "暂停";
    updateHUD();
  });

  btnUndo.addEventListener("click", () => {
    if (phase !== "prep" || queue.length === 0) return;
    const removed = queue.pop();
    budgetLeft += UNITS[removed.unitId].cost;
    SFX.remove();
    renderLanes();
    renderQueue();
    refreshShopAffordability();
    updateHUD();
  });

  btnLoadLast.addEventListener("click", () => {
    const key = getQueueKey();
    if (phase !== "prep" || !lastQueues[key]) return;
    loadCurrentLevel(lastQueues[key]);
    SFX.recruit();
  });

  btnClearQueue.addEventListener("click", () => {
    if (phase !== "prep") return;
    queue = [];
    budgetLeft = budgetTotal;
    SFX.remove();
    renderLanes();
    renderQueue();
    refreshShopAffordability();
    updateHUD();
  });

  skillSmoke.addEventListener("click", () => {
    if (phase !== "battle" || smokeCd > 0) return;
    aimingSmoke = !aimingSmoke;
    skillSmoke.classList.toggle("active-aim", aimingSmoke);
    if (aimingSmoke) towerTooltip.classList.add("hidden");
    updateHUD();
  });

  skillRage.addEventListener("click", () => {
    if (phase !== "battle" || rageCd > 0) return;
    rageActive = SKILLS.rage.dur;
    rageCd = getEffectiveSkillCd("rage");
    for (const m of activeMonsters) {
      spawnParticles(m.x, m.y, "#f87171", 6, 70, 2.5);
    }
    addFloatText(W / 2, 54, "🔥 全军狂暴！移速+50% 减伤+25%", "#fca5a5");
    SFX.rage();
    updateHUD();
  });

  skillShield.addEventListener("click", () => {
    if (phase !== "battle" || shieldCd > 0) return;
    shieldCd = getEffectiveSkillCd("shield");
    for (const m of activeMonsters) {
      m.shield = SKILLS.shield.amount;
      m.shieldTimer = SKILLS.shield.dur;
      addRing(m.x, m.y, m.r + 16, "#c084fc", 0.35);
    }
    addFloatText(W / 2, 54, "🛡️ 暗影护盾展开！全军+48 护盾", "#d8b4fe");
    SFX.shield();
    updateHUD();
  });

  btnSpeed.addEventListener("click", () => {
    speedMul = speedMul === 1 ? 2 : speedMul === 2 ? 3 : 1;
    btnSpeed.textContent = `倍速：${speedMul}x`;
  });

  btnReset.addEventListener("click", () => {
    loadCurrentLevel(lastQueues[getQueueKey()]);
  });

  btnMute.addEventListener("click", () => {
    const nextMuted = !SFX.isMuted();
    SFX.setMuted(nextMuted);
    save.muted = nextMuted;
    btnMute.textContent = nextMuted ? "🔇" : "🔊";
    persistSave();
  });

  levelSelect.addEventListener("change", () => {
    mode = "campaign";
    levelIdx = Number(levelSelect.value);
    loadCurrentLevel();
  });

  btnModalNext.addEventListener("click", () => {
    if (mode === "endless") {
      endlessWave++;
      loadCurrentLevel();
    } else if (levelIdx < LEVELS.length - 1) {
      levelIdx++;
      loadCurrentLevel();
    }
  });

  btnModalTweak.addEventListener("click", () => {
    loadCurrentLevel(lastQueues[getQueueKey()]);
  });

  btnModalRetry.addEventListener("click", () => {
    loadCurrentLevel();
  });

  window.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (!techOverlay.classList.contains("hidden")) {
      if (e.code === "Escape") techOverlay.classList.add("hidden");
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (phase === "prep") btnLaunch.click();
      else if (phase === "battle") btnPause.click();
    } else if (e.key === "1") {
      skillSmoke.click();
    } else if (e.key === "2") {
      skillRage.click();
    } else if (e.key === "3") {
      skillShield.click();
    } else if (e.code === "KeyR") {
      loadCurrentLevel(lastQueues[getQueueKey()]);
    } else if (e.code === "KeyQ" || e.code === "KeyE") {
      if (phase === "prep" && currentLevel.lanes.length > 1) {
        selectedLane =
          (selectedLane + (e.code === "KeyE" ? 1 : currentLevel.lanes.length - 1)) % currentLevel.lanes.length;
        renderLanes();
      }
    } else if (e.code === "Escape" && aimingSmoke) {
      aimingSmoke = false;
      skillSmoke.classList.remove("active-aim");
      updateHUD();
    }
  });

  populateSelect();
  renderUnitShop();
  loadCurrentLevel();
  requestAnimationFrame(loop);
})();
