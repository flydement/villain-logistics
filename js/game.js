(function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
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

  const levelSelect = document.getElementById("levelSelect");
  const btnSpeed = document.getElementById("btnSpeed");
  const btnReset = document.getElementById("btnReset");
  const btnMute = document.getElementById("btnMute");
  const hudBudget = document.getElementById("hudBudget");
  const hudBreach = document.getElementById("hudBreach");
  const hudQueueCount = document.getElementById("hudQueueCount");
  const hudPhase = document.getElementById("hudPhase");
  const laneBtns = document.getElementById("laneBtns");
  const unitShop = document.getElementById("unitShop");
  const queueList = document.getElementById("queueList");
  const btnClearQueue = document.getElementById("btnClearQueue");
  const btnLaunch = document.getElementById("btnLaunch");
  const skillSmoke = document.getElementById("skillSmoke");
  const skillRage = document.getElementById("skillRage");
  const smokeCdEl = document.getElementById("smokeCd");
  const rageCdEl = document.getElementById("rageCd");
  const overlay = document.getElementById("overlay");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const btnModalNext = document.getElementById("btnModalNext");
  const btnModalRetry = document.getElementById("btnModalRetry");

  const STORE_KEY = "villain_logistics_save_v1";
  let save = { cleared: {}, bestLeft: {}, muted: false };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        save = { cleared: parsed.cleared || {}, bestLeft: parsed.bestLeft || {}, muted: !!parsed.muted };
      }
    }
  } catch (e) {}

  function persistSave() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  let audioCtx = null;
  let muted = save.muted;
  btnMute.textContent = muted ? "🔇" : "🔊";

  function play(freq, dur, type, vol) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type || "triangle";
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(vol || 0.05, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  const UNITS = {
    goblin: { id: "goblin", name: "哥布林斥候", icon: "🟢", cost: 10, hp: 55, speed: 95, r: 9, color: "#4ade80", desc: "便宜高速，适合冲刺突破" },
    orc: { id: "orc", name: "重甲盾兽人", icon: "🛡️", cost: 22, hp: 220, speed: 46, r: 14, color: "#94a3b8", desc: "超高血量，顶在最前排抗塔" },
    flame: { id: "flame", name: "火焰精灵", icon: "🔥", cost: 16, hp: 85, speed: 78, r: 10, color: "#fb923c", immuneSlow: true, desc: "免疫冰霜减速，克制冰塔" },
    lich: { id: "lich", name: "祭司巫妖", icon: "🔮", cost: 24, hp: 110, speed: 56, r: 11, color: "#c084fc", healer: true, desc: "持续为周围友军回复生命" },
    slime: { id: "slime", name: "母体史莱姆", icon: "💧", cost: 18, hp: 105, speed: 60, r: 12, color: "#38bdf8", split: true, desc: "阵亡时分裂成 2 只小史莱姆" }
  };

  const TOWER_TYPES = {
    arrow: { name: "箭塔", range: 135, dmg: 18, cd: 0.55, color: "#facc15", splash: 0, slow: 0 },
    frost: { name: "冰霜塔", range: 130, dmg: 10, cd: 0.9, color: "#38bdf8", splash: 42, slow: 0.52 },
    cannon: { name: "重炮塔", range: 145, dmg: 38, cd: 1.55, color: "#f87171", splash: 56, slow: 0 },
    laser: { name: "圣光塔", range: 150, dmg: 26, cd: 0.85, color: "#e879f9", splash: 0, slow: 0 }
  };

  const LEVELS = [
    {
      name: "第 1 关 · 哨所试探",
      budget: 110,
      goal: 5,
      lanes: [{ name: "中路", pts: [{ x: 30, y: 230 }, { x: 260, y: 230 }, { x: 460, y: 150 }, { x: 710, y: 230 }] }],
      towers: [{ type: "arrow", x: 260, y: 145 }, { type: "arrow", x: 460, y: 255 }]
    },
    {
      name: "第 2 关 · 冰火分岔",
      budget: 140,
      goal: 6,
      lanes: [
        { name: "上路（冰塔）", pts: [{ x: 30, y: 230 }, { x: 200, y: 100 }, { x: 540, y: 100 }, { x: 710, y: 230 }] },
        { name: "下路（重炮）", pts: [{ x: 30, y: 230 }, { x: 200, y: 360 }, { x: 540, y: 360 }, { x: 710, y: 230 }] }
      ],
      towers: [{ type: "frost", x: 310, y: 155 }, { type: "arrow", x: 470, y: 155 }, { type: "cannon", x: 370, y: 300 }]
    },
    {
      name: "第 3 关 · 炮火峡谷",
      budget: 170,
      goal: 8,
      lanes: [
        { name: "上路", pts: [{ x: 30, y: 140 }, { x: 340, y: 140 }, { x: 540, y: 230 }, { x: 710, y: 230 }] },
        { name: "下路", pts: [{ x: 30, y: 330 }, { x: 340, y: 330 }, { x: 540, y: 230 }, { x: 710, y: 230 }] }
      ],
      towers: [{ type: "cannon", x: 260, y: 235 }, { type: "frost", x: 450, y: 150 }, { type: "arrow", x: 560, y: 315 }]
    },
    {
      name: "第 4 关 · 圣光防线",
      budget: 210,
      goal: 9,
      lanes: [
        { name: "上路", pts: [{ x: 30, y: 230 }, { x: 180, y: 90 }, { x: 560, y: 90 }, { x: 710, y: 230 }] },
        { name: "中路", pts: [{ x: 30, y: 230 }, { x: 370, y: 230 }, { x: 710, y: 230 }] },
        { name: "下路", pts: [{ x: 30, y: 230 }, { x: 180, y: 370 }, { x: 560, y: 370 }, { x: 710, y: 230 }] }
      ],
      towers: [
        { type: "laser", x: 340, y: 155 },
        { type: "frost", x: 340, y: 305 },
        { type: "cannon", x: 520, y: 165 },
        { type: "arrow", x: 520, y: 295 }
      ]
    },
    {
      name: "第 5 关 · 英雄主城总攻",
      budget: 260,
      goal: 11,
      lanes: [
        { name: "北翼", pts: [{ x: 30, y: 230 }, { x: 170, y: 80 }, { x: 550, y: 80 }, { x: 710, y: 230 }] },
        { name: "中锋", pts: [{ x: 30, y: 230 }, { x: 260, y: 190 }, { x: 480, y: 270 }, { x: 710, y: 230 }] },
        { name: "南翼", pts: [{ x: 30, y: 230 }, { x: 170, y: 380 }, { x: 550, y: 380 }, { x: 710, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 250, y: 120 },
        { type: "cannon", x: 380, y: 170 },
        { type: "laser", x: 380, y: 300 },
        { type: "arrow", x: 540, y: 150 },
        { type: "cannon", x: 540, y: 310 }
      ]
    }
  ];

  let levelIdx = 0;
  let speedMul = 1;
  let selectedLane = 0;
  let phase = "prep";
  let budgetLeft = 100;
  let queue = [];
  let spawnQueue = [];
  let spawnTimer = 0;
  let activeMonsters = [];
  let towers = [];
  let projectiles = [];
  let breached = 0;
  let smokeCd = 0;
  let rageCd = 0;
  let rageActive = 0;
  let aimingSmoke = false;

  function populateSelect() {
    levelSelect.innerHTML = "";
    LEVELS.forEach((l, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      const mark = save.cleared[i] ? "✓ " : "";
      const best = typeof save.bestLeft[i] === "number" ? ` (余${save.bestLeft[i]}💎)` : "";
      opt.textContent = mark + l.name + best;
      levelSelect.appendChild(opt);
    });
    levelSelect.value = levelIdx;
  }

  function renderUnitShop() {
    unitShop.innerHTML = "";
    Object.values(UNITS).forEach((u) => {
      const btn = document.createElement("button");
      btn.className = "unit-card";
      btn.innerHTML = `<div><div class="name">${u.icon} ${u.name}</div><div class="desc">${u.desc}</div></div><div class="cost">${u.cost} 💎</div>`;
      btn.addEventListener("click", () => {
        if (phase !== "prep" || budgetLeft < u.cost) return;
        budgetLeft -= u.cost;
        queue.push({ unitId: u.id, lane: selectedLane });
        play(520, 0.06, "triangle", 0.05);
        renderQueue();
        updateHUD();
      });
      unitShop.appendChild(btn);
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
    if (queue.length === 0) {
      queueList.innerHTML = '<span class="muted">点击上方兵种编排波次…</span>';
      return;
    }
    queueList.innerHTML = "";
    queue.forEach((item, idx) => {
      const u = UNITS[item.unitId];
      const chip = document.createElement("span");
      chip.className = "queue-chip";
      chip.title = "点击移除并退还魔晶";
      chip.textContent = `${u.icon}${lv.lanes.length > 1 ? "[" + (item.lane + 1) + "]" : ""}`;
      chip.addEventListener("click", () => {
        if (phase !== "prep") return;
        budgetLeft += u.cost;
        queue.splice(idx, 1);
        renderQueue();
        updateHUD();
      });
      queueList.appendChild(chip);
    });
  }

  function loadLevel(idx) {
    levelIdx = idx;
    levelSelect.value = idx;
    const lv = LEVELS[idx];
    selectedLane = 0;
    phase = "prep";
    budgetLeft = lv.budget;
    queue = [];
    spawnQueue = [];
    activeMonsters = [];
    projectiles = [];
    breached = 0;
    smokeCd = 0;
    rageCd = 0;
    rageActive = 0;
    aimingSmoke = false;
    towers = lv.towers.map((t) => ({ ...t, spec: TOWER_TYPES[t.type], cd: 0, blindTimer: 0 }));
    overlay.classList.add("hidden");
    btnLaunch.disabled = false;
    skillSmoke.disabled = true;
    skillRage.disabled = true;
    skillSmoke.classList.remove("active-aim");
    renderLanes();
    renderQueue();
    updateHUD();
  }

  function updateHUD() {
    const lv = LEVELS[levelIdx];
    hudBudget.textContent = budgetLeft;
    hudBreach.textContent = `${breached} / ${lv.goal}`;
    hudQueueCount.textContent = phase === "prep" ? queue.length : spawnQueue.length + activeMonsters.length;
    hudPhase.textContent = phase === "prep" ? "备战配兵" : phase === "battle" ? "激战中" : phase === "won" ? "大获全胜" : "攻势受挫";
    smokeCdEl.textContent = smokeCd > 0 ? smokeCd.toFixed(1) + "s" : aimingSmoke ? "请点塔" : "就绪";
    rageCdEl.textContent = rageCd > 0 ? rageCd.toFixed(1) + "s" : rageActive > 0 ? "狂暴中!" : "就绪";
    if (phase === "battle") {
      skillSmoke.disabled = smokeCd > 0;
      skillRage.disabled = rageCd > 0;
    }
  }

  function spawnMonster(unitId, laneIdx, customPos, customPtIdx, mini) {
    const lv = LEVELS[levelIdx];
    const lane = lv.lanes[laneIdx] || lv.lanes[0];
    const u = UNITS[unitId];
    activeMonsters.push({
      unitId,
      laneIdx,
      pts: lane.pts,
      ptIdx: customPtIdx || 1,
      x: customPos ? customPos.x : lane.pts[0].x,
      y: customPos ? customPos.y : lane.pts[0].y,
      hp: mini ? 38 : u.hp,
      maxHp: mini ? 38 : u.hp,
      speed: mini ? 84 : u.speed,
      r: mini ? 7 : u.r,
      color: u.color,
      immuneSlow: !!u.immuneSlow,
      healer: !!u.healer && !mini,
      split: !!u.split && !mini,
      slowTimer: 0,
      healTimer: 1.0
    });
  }

  function update(dt) {
    if (phase !== "battle") return;
    const sdt = dt * speedMul;

    if (smokeCd > 0) smokeCd = Math.max(0, smokeCd - sdt);
    if (rageCd > 0) rageCd = Math.max(0, rageCd - sdt);
    if (rageActive > 0) rageActive = Math.max(0, rageActive - sdt);

    if (spawnQueue.length > 0) {
      spawnTimer -= sdt;
      if (spawnTimer <= 0) {
        const next = spawnQueue.shift();
        spawnMonster(next.unitId, next.lane);
        spawnTimer = 0.48;
      }
    }

    for (let i = activeMonsters.length - 1; i >= 0; i--) {
      const m = activeMonsters[i];
      if (m.slowTimer > 0) m.slowTimer -= sdt;
      if (m.healer) {
        m.healTimer -= sdt;
        if (m.healTimer <= 0) {
          m.healTimer = 1.1;
          for (const ally of activeMonsters) {
            if (Math.hypot(ally.x - m.x, ally.y - m.y) < 85) {
              ally.hp = Math.min(ally.maxHp, ally.hp + 18);
            }
          }
        }
      }
      const target = m.pts[m.ptIdx];
      const dx = target.x - m.x, dy = target.y - m.y;
      const dist = Math.hypot(dx, dy);
      let spd = m.speed;
      if (m.slowTimer > 0 && !m.immuneSlow) spd *= 0.5;
      if (rageActive > 0) spd *= 1.45;
      if (dist <= spd * sdt + 2) {
        m.x = target.x; m.y = target.y;
        m.ptIdx++;
        if (m.ptIdx >= m.pts.length) {
          breached++;
          play(720, 0.1, "triangle", 0.06);
          activeMonsters.splice(i, 1);
          continue;
        }
      } else {
        m.x += (dx / dist) * spd * sdt;
        m.y += (dy / dist) * spd * sdt;
      }
    }

    for (const t of towers) {
      if (t.blindTimer > 0) { t.blindTimer -= sdt; continue; }
      if (t.cd > 0) { t.cd -= sdt; continue; }
      let best = null, bestProgress = -1;
      for (const m of activeMonsters) {
        if (Math.hypot(m.x - t.x, m.y - t.y) <= t.spec.range) {
          const prog = m.ptIdx * 1000 + m.x;
          if (prog > bestProgress) { bestProgress = prog; best = m; }
        }
      }
      if (best) {
        t.cd = t.spec.cd;
        projectiles.push({
          x: t.x, y: t.y, tx: best.x, ty: best.y, target: best,
          speed: 360, dmg: t.spec.dmg, splash: t.spec.splash, slow: t.spec.slow, color: t.spec.color
        });
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (p.target && activeMonsters.includes(p.target)) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= p.speed * sdt + 6) {
        if (p.splash > 0) {
          for (const m of activeMonsters) {
            if (Math.hypot(m.x - p.tx, m.y - p.ty) <= p.splash) {
              m.hp -= p.dmg;
              if (p.slow > 0 && !m.immuneSlow) m.slowTimer = 2.0;
            }
          }
        } else if (p.target && activeMonsters.includes(p.target)) {
          p.target.hp -= p.dmg;
          if (p.slow > 0 && !p.target.immuneSlow) p.target.slowTimer = 2.0;
        }
        projectiles.splice(i, 1);
      } else {
        p.x += (dx / d) * p.speed * sdt;
        p.y += (dy / d) * p.speed * sdt;
      }
    }

    for (let i = activeMonsters.length - 1; i >= 0; i--) {
      const m = activeMonsters[i];
      if (m.hp <= 0) {
        if (m.split) {
          spawnMonster("slime", m.laneIdx, { x: m.x - 8, y: m.y - 6 }, m.ptIdx, true);
          spawnMonster("slime", m.laneIdx, { x: m.x + 8, y: m.y + 6 }, m.ptIdx, true);
        }
        activeMonsters.splice(i, 1);
      }
    }

    const lv = LEVELS[levelIdx];
    if (breached >= lv.goal) {
      phase = "won";
      save.cleared[levelIdx] = true;
      if (typeof save.bestLeft[levelIdx] !== "number" || budgetLeft > save.bestLeft[levelIdx]) {
        save.bestLeft[levelIdx] = budgetLeft;
      }
      persistSave();
      populateSelect();
      play(660, 0.2, "triangle", 0.09);
      modalTitle.textContent = `攻陷 ${lv.name}！`;
      modalDesc.textContent = `成功突破 ${breached} 只魔王军，剩余魔晶 ${budgetLeft}（历史最高余量 ${save.bestLeft[levelIdx]}）！`;
      btnModalNext.style.display = levelIdx < LEVELS.length - 1 ? "inline-block" : "none";
      overlay.classList.remove("hidden");
    } else if (spawnQueue.length === 0 && activeMonsters.length === 0) {
      phase = "lost";
      play(180, 0.25, "sawtooth", 0.08);
      modalTitle.textContent = "攻势受挫";
      modalDesc.textContent = `本次突破了 ${breached} / ${lv.goal} 只。试试调整前排盾兽人与后排脆皮的出场顺序或切换路线！`;
      btnModalNext.style.display = "none";
      overlay.classList.remove("hidden");
    }

    updateHUD();
  }

  function draw() {
    const lv = LEVELS[levelIdx];
    ctx.fillStyle = "#26301f";
    ctx.fillRect(0, 0, W, H);

    lv.lanes.forEach((ln, idx) => {
      ctx.save();
      ctx.strokeStyle = idx === selectedLane && phase === "prep" ? "#7a6345" : "#4f402e";
      ctx.lineWidth = 34;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(ln.pts[0].x, ln.pts[0].y);
      for (let i = 1; i < ln.pts.length; i++) ctx.lineTo(ln.pts[i].x, ln.pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = "rgba(240, 180, 76, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.stroke();
      ctx.restore();
    });

    ctx.fillStyle = "#9333ea";
    ctx.beginPath(); ctx.arc(30, 230, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("魔门", 30, 230);

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(710, 230, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#082032"; ctx.fillText("主城", 710, 230);

    for (const t of towers) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.spec.range, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.fill();
      ctx.strokeStyle = aimingSmoke ? "rgba(96, 165, 250, 0.65)" : "rgba(255,255,255,0.1)";
      ctx.lineWidth = aimingSmoke ? 1.8 : 1;
      ctx.stroke();

      ctx.fillStyle = t.blindTimer > 0 ? "#64748b" : t.spec.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1b140d";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#1b140d";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t.blindTimer > 0 ? "致盲" : t.spec.name.slice(0, 2), t.x, t.y);
      ctx.restore();
    }

    for (const m of activeMonsters) {
      ctx.save();
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rageActive > 0 ? "#ef4444" : "#1a130c";
      ctx.lineWidth = 2;
      ctx.stroke();

      const bw = m.r * 2.2;
      const ratio = Math.max(0, m.hp / m.maxHp);
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(m.x - bw / 2, m.y - m.r - 8, bw, 4);
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(m.x - bw / 2, m.y - m.r - 8, bw * ratio, 4);
      ctx.restore();
    }

    for (const p of projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let last = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  btnLaunch.addEventListener("click", () => {
    if (phase !== "prep" || queue.length === 0) return;
    phase = "battle";
    spawnQueue = queue.slice();
    spawnTimer = 0.05;
    btnLaunch.disabled = true;
    play(320, 0.18, "sawtooth", 0.06);
    updateHUD();
  });

  btnClearQueue.addEventListener("click", () => {
    if (phase !== "prep") return;
    const lv = LEVELS[levelIdx];
    queue = [];
    budgetLeft = lv.budget;
    renderQueue();
    updateHUD();
  });

  skillSmoke.addEventListener("click", () => {
    if (phase !== "battle" || smokeCd > 0) return;
    aimingSmoke = !aimingSmoke;
    skillSmoke.classList.toggle("active-aim", aimingSmoke);
    updateHUD();
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (!aimingSmoke || phase !== "battle") return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    const hit = towers.find((t) => Math.hypot(t.x - mx, t.y - my) < 32);
    if (hit) {
      hit.blindTimer = 3.5;
      smokeCd = 9.0;
      aimingSmoke = false;
      skillSmoke.classList.remove("active-aim");
      play(260, 0.16, "sine", 0.07);
      updateHUD();
    }
  });

  skillRage.addEventListener("click", () => {
    if (phase !== "battle" || rageCd > 0) return;
    rageActive = 4.0;
    rageCd = 11.0;
    play(620, 0.18, "triangle", 0.08);
    updateHUD();
  });

  window.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (phase === "prep") btnLaunch.click();
      else if (phase === "battle") btnSpeed.click();
    } else if (e.key === "1") skillSmoke.click();
    else if (e.key === "2") skillRage.click();
    else if (e.code === "KeyR") loadLevel(levelIdx);
  });

  btnSpeed.addEventListener("click", () => {
    speedMul = speedMul === 1 ? 2 : 1;
    btnSpeed.textContent = `倍速：${speedMul}x`;
  });
  btnReset.addEventListener("click", () => loadLevel(levelIdx));
  btnMute.addEventListener("click", () => {
    muted = !muted;
    save.muted = muted;
    btnMute.textContent = muted ? "🔇" : "🔊";
    persistSave();
  });
  levelSelect.addEventListener("change", () => loadLevel(Number(levelSelect.value)));
  btnModalNext.addEventListener("click", () => {
    if (levelIdx < LEVELS.length - 1) loadLevel(levelIdx + 1);
  });
  btnModalRetry.addEventListener("click", () => loadLevel(levelIdx));

  populateSelect();
  renderUnitShop();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
