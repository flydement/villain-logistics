(function () {
  "use strict";

  const { UNITS, TOWER_TYPES, SKILLS, LEVELS } = window.VL_DATA;
  const SFX = window.VL_AUDIO;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const canvasBox = document.getElementById("canvasBox");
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
  const levelSelect = document.getElementById("levelSelect");
  const btnPause = document.getElementById("btnPause");
  const btnSpeed = document.getElementById("btnSpeed");
  const btnReset = document.getElementById("btnReset");
  const btnMute = document.getElementById("btnMute");
  const hudBudget = document.getElementById("hudBudget");
  const hudBreach = document.getElementById("hudBreach");
  const hudQueueCount = document.getElementById("hudQueueCount");
  const hudPhase = document.getElementById("hudPhase");
  const laneBtns = document.getElementById("laneBtns");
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

  // Save persistence (with v1 migration)
  const STORE_KEY_V2 = "villain_logistics_save_v2";
  const STORE_KEY_V1 = "villain_logistics_save_v1";
  let save = { cleared: {}, stars: {}, bestLeft: {}, muted: false };
  try {
    const rawV2 = localStorage.getItem(STORE_KEY_V2);
    if (rawV2) {
      const p = JSON.parse(rawV2);
      if (p && typeof p === "object") {
        save = {
          cleared: p.cleared || {},
          stars: p.stars || {},
          bestLeft: p.bestLeft || {},
          muted: !!p.muted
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

  // Game state
  let levelIdx = 0;
  let speedMul = 1;
  let paused = false;
  let selectedLane = 0;
  let phase = "prep"; // prep | battle | won | lost
  let budgetLeft = 110;
  let queue = [];
  const lastQueues = {};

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

  const pointer = { x: -1000, y: -1000, inside: false };
  let hoveredTower = null;

  // Helpers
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

  function buildScenery(lv, idx) {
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
    const rand = seededRandom((idx + 1) * 9173);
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

  function updateTotalStars() {
    let sum = 0;
    for (let i = 0; i < LEVELS.length; i++) {
      sum += save.stars[i] || 0;
    }
    totalStarsEl.textContent = `★ ${sum} / ${LEVELS.length * 3}`;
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
    updateTotalStars();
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
      renderQueue();
      updateHUD();
      refreshShopAffordability();
    }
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
    cards.forEach((c) => {
      const u = UNITS[c.dataset.unitId];
      c.disabled = phase !== "prep" || budgetLeft < u.cost;
    });
    multis.forEach((m) => {
      const u = UNITS[m.dataset.unitId];
      m.disabled = phase !== "prep" || budgetLeft < u.cost;
    });
  }

  function renderLanes() {
    const lv = LEVELS[levelIdx];
    laneBtns.innerHTML = "";
    lv.lanes.forEach((ln, idx) => {
      const b = document.createElement("button");
      b.className = "lane-btn" + (idx === selectedLane ? " active" : "");
      b.textContent = ln.name;
      b.addEventListener("click", () => {
        selectedLane = idx;
        renderLanes();
      });
      laneBtns.appendChild(b);
    });
  }

  function renderQueue() {
    const lv = LEVELS[levelIdx];
    let totalHp = 0;
    queue.forEach((it) => {
      totalHp += UNITS[it.unitId].hp;
    });
    queueSummary.textContent = `总生命 ${totalHp} · 共 ${queue.length} 只 · 预计花销 ${lv.budget - budgetLeft} 💎`;

    btnUndo.disabled = phase !== "prep" || queue.length === 0;
    btnClearQueue.disabled = phase !== "prep" || queue.length === 0;
    btnLoadLast.disabled = phase !== "prep" || !lastQueues[levelIdx] || lastQueues[levelIdx].length === 0;

    if (queue.length === 0) {
      queueList.innerHTML = '<span class="muted">点击上方兵种编排波次…</span>';
      return;
    }
    queueList.innerHTML = "";
    queue.forEach((item, idx) => {
      const u = UNITS[item.unitId];
      const chip = document.createElement("span");
      chip.className = "queue-chip";
      chip.title = `#${idx + 1} ${u.name}（点击移除并退还 ${u.cost} 魔晶）`;
      const laneBadge = lv.lanes.length > 1 ? `<span class="chip-lane">${item.lane + 1}路</span>` : "";
      chip.innerHTML = `${u.icon}${laneBadge}`;
      chip.addEventListener("click", () => {
        if (phase !== "prep") return;
        budgetLeft += u.cost;
        queue.splice(idx, 1);
        SFX.remove();
        renderQueue();
        updateHUD();
        refreshShopAffordability();
      });
      queueList.appendChild(chip);
    });
  }

  function loadLevel(idx, restoreQueue) {
    levelIdx = idx;
    levelSelect.value = idx;
    const lv = LEVELS[idx];
    selectedLane = 0;
    phase = "prep";
    paused = false;
    budgetLeft = lv.budget;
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
    towerTooltip.classList.add("hidden");

    towers = lv.towers.map((t) => ({
      ...t,
      spec: TOWER_TYPES[t.type],
      cd: 0,
      blindTimer: 0,
      stunReason: "",
      angle: Math.PI,
      recoil: 0,
      damageDealt: 0
    }));

    buildScenery(lv, idx);
    levelTip.textContent = lv.tip;
    overlay.classList.add("hidden");
    btnLaunch.disabled = false;
    btnPause.disabled = true;
    btnPause.textContent = "暂停";
    skillSmoke.disabled = true;
    skillRage.disabled = true;
    skillShield.disabled = true;
    skillSmoke.classList.remove("active-aim");

    renderLanes();
    renderQueue();
    refreshShopAffordability();
    updateHUD();
  }

  function updateHUD() {
    const lv = LEVELS[levelIdx];
    hudBudget.textContent = `${budgetLeft} 💎`;
    hudBreach.textContent = `${breached} / ${lv.goal}`;
    hudQueueCount.textContent = phase === "prep" ? `${queue.length} 待出` : `${spawnQueue.length} / ${activeMonsters.length}`;
    hudPhase.textContent =
      phase === "prep" ? "备战配兵" :
      paused ? "已暂停" :
      phase === "battle" ? "激战中" :
      phase === "won" ? "大获全胜" : "攻势受挫";

    smokeCdEl.textContent = smokeCd > 0 ? `${smokeCd.toFixed(1)}s` : aimingSmoke ? "点地图" : "就绪";
    rageCdEl.textContent = rageCd > 0 ? `${rageCd.toFixed(1)}s` : rageActive > 0 ? "狂暴!" : "就绪";
    shieldCdEl.textContent = shieldCd > 0 ? `${shieldCd.toFixed(1)}s` : "就绪";

    smokeFill.style.width = smokeCd > 0 ? `${(1 - smokeCd / SKILLS.smoke.cd) * 100}%` : "0%";
    rageFill.style.width = rageCd > 0 ? `${(1 - rageCd / SKILLS.rage.cd) * 100}%` : "0%";
    shieldFill.style.width = shieldCd > 0 ? `${(1 - shieldCd / SKILLS.shield.cd) * 100}%` : "0%";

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
    const lv = LEVELS[levelIdx];
    const lane = lv.lanes[laneIdx] || lv.lanes[0];
    const u = UNITS[unitId];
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
      speed: mini ? 88 : u.speed,
      r: mini ? 7 : u.r,
      color: u.color,
      accent: u.accent,
      immuneSlow: !!u.immuneSlow,
      healer: !!u.healer && !mini,
      split: !!u.split && !mini,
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
    if (isSingleTarget && m.evade > 0 && Math.random() < m.evade) {
      addFloatText(m.x, m.y - m.r - 6, "闪避!", "#c4b5fd");
      return;
    }
    let dmg = rawDmg * (1 - (m.armor || 0));
    if (rageActive > 0) dmg *= 0.75; // +25% damage resistance during rage
    if (m.shield > 0) {
      const absorbed = Math.min(m.shield, dmg);
      m.shield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      m.hp -= dmg;
      m.hitFlash = 0.12;
      if (sourceTower) sourceTower.damageDealt += dmg;
    }
  }

  function update(dt) {
    animTime += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 18);

    // Visual effects decay smoothly even right after battle ends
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

    // Spawn queue
    if (spawnQueue.length > 0) {
      spawnTimer -= sdt;
      if (spawnTimer <= 0) {
        const next = spawnQueue.shift();
        spawnMonster(next.unitId, next.lane);
        spawnTimer = 0.44;
      }
    }

    // Monsters move & heal
    for (let i = activeMonsters.length - 1; i >= 0; i--) {
      const m = activeMonsters[i];
      if (m.slowTimer > 0) m.slowTimer -= sdt;
      if (m.hitFlash > 0) m.hitFlash -= sdt;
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
          beams.push({ kind: "laser", pts: [{ x: t.x, y: t.y }, { x: best.x, y: best.y }], color: t.spec.color, life: 0.16, maxLife: 0.16 });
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
            // find next nearest unhit ally within 105px
            let nextTarget = null;
            let bestD = 105;
            for (const cand of activeMonsters) {
              if (hitSet.has(cand) || cand.hp <= 0) continue;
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
            target: best,
            sourceTower: t,
            kind: t.type,
            speed: t.type === "cannon" ? 290 : 390,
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
      if (p.target && activeMonsters.includes(p.target)) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= p.speed * sdt + 6) {
        if (p.splash > 0) {
          for (const m of activeMonsters) {
            if (Math.hypot(m.x - p.tx, m.y - p.ty) <= p.splash) {
              damageMonster(m, p.dmg, p.sourceTower, false);
              if (p.slow > 0 && !m.immuneSlow) m.slowTimer = 2.0;
            }
          }
          addRing(p.tx, p.ty, p.splash, p.kind === "frost" ? "rgba(56, 189, 248, 0.75)" : "rgba(248, 113, 113, 0.85)", 0.3);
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
    const lv = LEVELS[levelIdx];
    if (breached >= lv.goal) {
      finishBattle(true);
    } else if (spawnQueue.length === 0 && activeMonsters.length === 0) {
      finishBattle(false);
    }

    updateHUD();
  }

  function finishBattle(won) {
    const lv = LEVELS[levelIdx];
    phase = won ? "won" : "lost";
    btnPause.disabled = true;
    aimingSmoke = false;
    skillSmoke.classList.remove("active-aim");

    let topTower = towers[0];
    for (const t of towers) {
      if (t.damageDealt > (topTower ? topTower.damageDealt : -1)) topTower = t;
    }
    const threatLabel = topTower && topTower.damageDealt > 0
      ? `${topTower.spec.name} (${Math.round(topTower.damageDealt)}伤)`
      : "无";

    if (won) {
      let stars = 1;
      if (budgetLeft >= Math.floor(lv.budget * 0.24)) stars = 3;
      else if (budgetLeft >= Math.floor(lv.budget * 0.12) || breached >= lv.goal + 2) stars = 2;

      save.cleared[levelIdx] = true;
      if ((save.stars[levelIdx] || 0) < stars) save.stars[levelIdx] = stars;
      if (typeof save.bestLeft[levelIdx] !== "number" || budgetLeft > save.bestLeft[levelIdx]) {
        save.bestLeft[levelIdx] = budgetLeft;
      }
      persistSave();
      populateSelect();
      SFX.win();

      modalStars.innerHTML =
        `<span class="star-on">${"★".repeat(stars)}</span><span class="star-off">${"★".repeat(3 - stars)}</span>`;
      modalTitle.textContent = `攻陷 ${lv.name}！`;
      const nextStarHint = stars < 3
        ? `保留 ≥ ${Math.floor(lv.budget * 0.24)} 魔晶可拿满 3 星！`
        : "完美后勤调度，已达成三星评级！";
      modalDesc.textContent = `成功突破 ${breached} 只魔王军！${nextStarHint}`;
      btnModalNext.style.display = levelIdx < LEVELS.length - 1 ? "inline-block" : "none";
    } else {
      SFX.lose();
      modalStars.innerHTML = `<span class="star-off">★★★</span>`;
      modalTitle.textContent = "攻势受挫";
      modalDesc.textContent = `本次突破了 ${breached} / ${lv.goal} 只。点击「微调上次配兵」可保留原阵型直接调整顺序或增减兵力！`;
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
    // Rich dark grass gradient
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.65);
    grad.addColorStop(0, "#2d3924");
    grad.addColorStop(1, "#1c2417");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Scenery props (trees & rocks)
    for (const pr of props) {
      ctx.save();
      if (pr.kind === "tree") {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath(); ctx.ellipse(pr.x + 2, pr.y + 4, pr.r, pr.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pr.shade > 0.5 ? "#22331c" : "#293d22";
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(116, 175, 92, 0.22)";
        ctx.beginPath(); ctx.arc(pr.x - pr.r * 0.28, pr.y - pr.r * 0.28, pr.r * 0.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#3a3832";
        ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 0.9, pr.r * 0.65, pr.shade, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath(); ctx.ellipse(pr.x - 2, pr.y - 2, pr.r * 0.45, pr.r * 0.3, pr.shade, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Roads
    lv.lanes.forEach((ln, idx) => {
      const isSelected = idx === selectedLane && phase === "prep";
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Stone border
      ctx.strokeStyle = isSelected ? "#9b7b4c" : "#3a2f22";
      ctx.lineWidth = 40;
      ctx.beginPath();
      ctx.moveTo(ln.pts[0].x, ln.pts[0].y);
      for (let i = 1; i < ln.pts.length; i++) ctx.lineTo(ln.pts[i].x, ln.pts[i].y);
      ctx.stroke();

      // Road bed
      ctx.strokeStyle = isSelected ? "#695439" : "#4b3d2c";
      ctx.lineWidth = 32;
      ctx.stroke();

      // Animated directional dash
      ctx.strokeStyle = isSelected ? "rgba(242, 184, 75, 0.68)" : "rgba(242, 184, 75, 0.22)";
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -animTime * (isSelected ? 42 : 18);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPortalsAndCastles(lv) {
    // Demon Portals
    for (const p of portals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      glow.addColorStop(0, "rgba(192, 132, 252, 0.85)");
      glow.addColorStop(0.6, "rgba(147, 51, 234, 0.45)");
      glow.addColorStop(1, "rgba(147, 51, 234, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

      ctx.rotate(animTime * 1.4);
      ctx.strokeStyle = "#d8b4fe";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-animTime * 1.4);

      ctx.fillStyle = "#581c87";
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f5d0fe";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("魔门", 0, 0.5);
      ctx.restore();
    }

    // Hero Castle(s)
    const breachRatio = Math.min(1, breached / lv.goal);
    for (const c of castles) {
      ctx.save();
      ctx.translate(c.x, c.y);

      // Progress ring
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();

      if (breachRatio > 0) {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * breachRatio);
        ctx.stroke();
      }

      // Stone keep
      ctx.fillStyle = "#cbd5e1";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Inner crystal core
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("主城", 0, 0.5);
      ctx.restore();
    }
  }

  function drawTowers() {
    for (const t of towers) {
      const isHovered = hoveredTower === t;
      const inSmokePreview =
        aimingSmoke && pointer.inside && Math.hypot(t.x - pointer.x, t.y - pointer.y) <= SKILLS.smoke.radius;

      ctx.save();
      // Range circle
      if (isHovered || inSmokePreview || phase === "prep") {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.spec.range, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? "rgba(242, 184, 75, 0.09)" : "rgba(255,255,255,0.025)";
        ctx.fill();
        ctx.strokeStyle = inSmokePreview
          ? "rgba(96, 165, 250, 0.8)"
          : isHovered
          ? "rgba(242, 184, 75, 0.72)"
          : "rgba(255,255,255,0.1)";
        ctx.lineWidth = isHovered || inSmokePreview ? 1.8 : 1;
        ctx.stroke();
      }

      // Base shadow & plinth
      ctx.translate(t.x, t.y);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(0, 5, 19, 14, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = t.blindTimer > 0 ? "#475569" : t.spec.dark;
      ctx.strokeStyle = isHovered ? "#fde047" : "#16110c";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Rotating turret details
      ctx.save();
      ctx.rotate(t.angle);
      const kick = -t.recoil * 3.5;
      if (t.type === "arrow") {
        ctx.strokeStyle = t.blindTimer > 0 ? "#94a3b8" : t.spec.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(kick - 4, -9); ctx.lineTo(kick + 8, 0); ctx.lineTo(kick - 4, 9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(kick - 7, 0); ctx.lineTo(kick + 12, 0); ctx.stroke();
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
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = t.blindTimer > 0 ? "#cbd5e1" : "#99f6e4";
        ctx.beginPath(); ctx.arc(0, 0, 4.5 + Math.sin(animTime * 9) * 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Label pill below tower
      ctx.fillStyle = "rgba(18, 13, 9, 0.85)";
      ctx.fillRect(-16, 14, 32, 13);
      ctx.fillStyle = t.blindTimer > 0 ? "#93c5fd" : "#f5ead6";
      ctx.font = "bold 9.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lbl = t.blindTimer > 0 ? `${t.stunReason || "致盲"}` : t.spec.short;
      ctx.fillText(lbl, 0, 20.5);

      // Stun/blind countdown ring
      if (t.blindTimer > 0) {
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t.blindTimer / 3.6));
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

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath(); ctx.ellipse(0, m.r * 0.85 - bob, m.r * 0.9, m.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();

      // Rage aura
      if (rageActive > 0) {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, m.r + 3.5, 0, Math.PI * 2); ctx.stroke();
      }

      // Unit-specific vector sprite
      const fill = m.hitFlash > 0 ? "#ffffff" : m.color;
      ctx.fillStyle = fill;
      ctx.strokeStyle = m.slowTimer > 0 && !m.immuneSlow ? "#38bdf8" : "#17110c";
      ctx.lineWidth = 2;

      if (m.unitId === "orc") {
        ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Front shield plate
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
        ctx.beginPath(); ctx.arc(0, 1, m.r * 0.42, 0, Math.PI * 2); ctx.fill();
      } else if (m.unitId === "sapper") {
        ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Bomb icon on back
        ctx.fillStyle = "#18181b";
        ctx.beginPath(); ctx.arc(3, -3, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.arc(6, -8, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (m.unitId === "lich") {
        ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (m.unitId === "slime") {
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.beginPath(); ctx.arc(-m.r * 0.3, -m.r * 0.3, m.r * 0.28, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Shadow shield bubble
      if (m.shield > 0) {
        ctx.strokeStyle = "#c084fc";
        ctx.fillStyle = "rgba(168, 85, 247, 0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, m.r + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // HP & Shield bar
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
    // Smoke clouds
    for (const sz of smokeZones) {
      const alpha = Math.min(1, sz.life / 0.8) * 0.42;
      ctx.save();
      const g = ctx.createRadialGradient(sz.x, sz.y, 12, sz.x, sz.y, sz.r);
      g.addColorStop(0, `rgba(148, 163, 184, ${alpha})`);
      g.addColorStop(0.75, `rgba(100, 116, 139, ${alpha * 0.7})`);
      g.addColorStop(1, "rgba(71, 85, 105, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sz.x, sz.y, sz.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Expanding rings
    for (const rg of rings) {
      const alpha = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Beams (Laser & Tesla)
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

    // Projectiles
    for (const p of projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.kind === "cannon" ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Float texts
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

    // Smoke aim preview
    if (aimingSmoke && phase === "battle" && pointer.inside) {
      ctx.save();
      ctx.fillStyle = "rgba(96, 165, 250, 0.14)";
      ctx.strokeStyle = "#60a5fa";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, SKILLS.smoke.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw() {
    const lv = LEVELS[levelIdx];
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    drawBackground(lv);
    drawPortalsAndCastles(lv);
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

  function updateTowerTooltip(c) {
    const found = towers.find((t) => Math.hypot(t.x - c.x, t.y - c.y) < 24);
    hoveredTower = found || null;
    if (!found || aimingSmoke) {
      towerTooltip.classList.add("hidden");
      return;
    }
    const sp = found.spec;
    const dps = (sp.dmg / sp.cd).toFixed(1);
    towerTooltip.innerHTML = `
      <div class="tt-head"><span>${sp.name}</span><span>DPS ${dps}</span></div>
      <div class="tt-stats">
        <span>伤害 ${sp.dmg}</span>
        <span>射程 ${sp.range}</span>
        <span>间隔 ${sp.cd}s</span>
        ${sp.splash ? `<span>溅射 ${sp.splash}</span>` : ""}
        ${sp.chain ? `<span>连锁 ${sp.chain}目标</span>` : ""}
      </div>
      <div class="tt-desc">${sp.desc}</div>
    `;
    towerTooltip.classList.remove("hidden");
    const tipW = towerTooltip.offsetWidth || 220;
    const tipH = towerTooltip.offsetHeight || 95;
    let left = c.relX + 16;
    let top = c.relY - 12;
    if (left + tipW > c.boxW - 8) left = c.relX - tipW - 16;
    if (top + tipH > c.boxH - 8) top = c.boxH - tipH - 8;
    if (top < 8) top = 8;
    towerTooltip.style.left = `${Math.max(8, left)}px`;
    towerTooltip.style.top = `${top}px`;
  }

  canvas.addEventListener("pointermove", (e) => {
    const c = getCanvasCoords(e);
    pointer.x = c.x;
    pointer.y = c.y;
    pointer.inside = true;
    updateTowerTooltip(c);
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.inside = false;
    hoveredTower = null;
    towerTooltip.classList.add("hidden");
  });

  canvas.addEventListener("pointerdown", (e) => {
    const c = getCanvasCoords(e);
    pointer.x = c.x;
    pointer.y = c.y;
    pointer.inside = true;

    if (aimingSmoke && phase === "battle") {
      let hitCount = 0;
      for (const t of towers) {
        if (Math.hypot(t.x - c.x, t.y - c.y) <= SKILLS.smoke.radius) {
          t.blindTimer = Math.max(t.blindTimer, SKILLS.smoke.dur);
          t.stunReason = "致盲";
          hitCount++;
        }
      }
      smokeZones.push({ x: c.x, y: c.y, r: SKILLS.smoke.radius, life: SKILLS.smoke.dur });
      spawnParticles(c.x, c.y, "#cbd5e1", 16, 85, 5);
      addFloatText(c.x, c.y - 10, hitCount > 0 ? `致盲 ${hitCount} 塔!` : "烟雾覆盖", "#93c5fd");
      smokeCd = SKILLS.smoke.cd;
      aimingSmoke = false;
      skillSmoke.classList.remove("active-aim");
      SFX.smoke();
      updateHUD();
      return;
    }

    // Click road during prep to switch lane
    if (phase === "prep") {
      const lv = LEVELS[levelIdx];
      if (lv.lanes.length > 1) {
        let bestIdx = -1;
        let bestDist = 26;
        lv.lanes.forEach((ln, idx) => {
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
    }
  });

  // Buttons
  btnLaunch.addEventListener("click", () => {
    if (phase !== "prep" || queue.length === 0) return;
    lastQueues[levelIdx] = queue.map((it) => ({ ...it }));
    phase = "battle";
    paused = false;
    spawnQueue = queue.slice();
    spawnTimer = 0.05;
    btnLaunch.disabled = true;
    btnPause.disabled = false;
    btnPause.textContent = "暂停";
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
    renderQueue();
    refreshShopAffordability();
    updateHUD();
  });

  btnLoadLast.addEventListener("click", () => {
    if (phase !== "prep" || !lastQueues[levelIdx]) return;
    loadLevel(levelIdx, lastQueues[levelIdx]);
    SFX.recruit();
  });

  btnClearQueue.addEventListener("click", () => {
    if (phase !== "prep") return;
    const lv = LEVELS[levelIdx];
    queue = [];
    budgetLeft = lv.budget;
    SFX.remove();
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
    rageCd = SKILLS.rage.cd;
    for (const m of activeMonsters) {
      spawnParticles(m.x, m.y, "#f87171", 6, 70, 2.5);
    }
    addFloatText(W / 2, 54, "🔥 全军狂暴！移速+50% 减伤+25%", "#fca5a5");
    SFX.rage();
    updateHUD();
  });

  skillShield.addEventListener("click", () => {
    if (phase !== "battle" || shieldCd > 0) return;
    shieldCd = SKILLS.shield.cd;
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
    loadLevel(levelIdx, lastQueues[levelIdx]);
  });

  btnMute.addEventListener("click", () => {
    const nextMuted = !SFX.isMuted();
    SFX.setMuted(nextMuted);
    save.muted = nextMuted;
    btnMute.textContent = nextMuted ? "🔇" : "🔊";
    persistSave();
  });

  levelSelect.addEventListener("change", () => loadLevel(Number(levelSelect.value)));
  btnModalNext.addEventListener("click", () => {
    if (levelIdx < LEVELS.length - 1) loadLevel(levelIdx + 1);
  });
  btnModalTweak.addEventListener("click", () => {
    loadLevel(levelIdx, lastQueues[levelIdx]);
  });
  btnModalRetry.addEventListener("click", () => {
    loadLevel(levelIdx);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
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
      loadLevel(levelIdx, lastQueues[levelIdx]);
    } else if (e.code === "KeyQ" || e.code === "KeyE") {
      const lv = LEVELS[levelIdx];
      if (phase === "prep" && lv.lanes.length > 1) {
        selectedLane = (selectedLane + (e.code === "KeyE" ? 1 : lv.lanes.length - 1)) % lv.lanes.length;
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
  loadLevel(0);
  requestAnimationFrame(loop);
})();
