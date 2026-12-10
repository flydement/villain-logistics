(function () {
  "use strict";

  const UNITS = {
    goblin: {
      id: "goblin",
      name: "哥布林斥候",
      short: "斥候",
      icon: "🟢",
      cost: 10,
      hp: 58,
      speed: 98,
      r: 9,
      armor: 0,
      color: "#4ade80",
      accent: "#166534",
      tag: "高速冲锋",
      desc: "造价低、移速极快，适合跟在盾兵后冲线"
    },
    orc: {
      id: "orc",
      name: "重甲盾兽人",
      short: "盾兽",
      icon: "🛡️",
      cost: 22,
      hp: 245,
      speed: 48,
      r: 14,
      armor: 0.22,
      color: "#94a3b8",
      accent: "#334155",
      tag: "减伤 22%",
      desc: "高血高甲，最前排吸收炮火的核心肉盾"
    },
    flame: {
      id: "flame",
      name: "火焰精灵",
      short: "火灵",
      icon: "🔥",
      cost: 16,
      hp: 90,
      speed: 80,
      r: 10,
      armor: 0,
      color: "#fb923c",
      accent: "#9a3412",
      immuneSlow: true,
      tag: "免疫冰霜",
      desc: "完全免疫冰霜减速，克制冰霜塔防线"
    },
    bat: {
      id: "bat",
      name: "暗影蝠群",
      short: "蝠群",
      icon: "🦇",
      cost: 15,
      hp: 72,
      speed: 92,
      r: 10,
      armor: 0,
      evade: 0.38,
      color: "#a78bfa",
      accent: "#4c1d95",
      tag: "38% 闪避",
      desc: "高机动且大概率闪避箭塔与圣光塔单体攻击"
    },
    slime: {
      id: "slime",
      name: "母体史莱姆",
      short: "史莱",
      icon: "💧",
      cost: 18,
      hp: 112,
      speed: 62,
      r: 12,
      armor: 0,
      color: "#38bdf8",
      accent: "#0369a1",
      split: true,
      tag: "阵亡分裂",
      desc: "阵亡分裂出 2 只高速小史莱姆，人海冲塔利器"
    },
    wraith: {
      id: "wraith",
      name: "幽影行者",
      short: "幽影",
      icon: "👻",
      cost: 20,
      hp: 102,
      speed: 78,
      r: 10.5,
      armor: 0,
      phaseStealth: true,
      phaseDur: 2.0,
      color: "#e2e8f0",
      accent: "#6366f1",
      tag: "半血潜行",
      desc: "生命低于 55% 时进入 2 秒相位潜行，无法被塔锁定"
    },
    lich: {
      id: "lich",
      name: "祭司巫妖",
      short: "巫妖",
      icon: "🔮",
      cost: 24,
      hp: 120,
      speed: 58,
      r: 11,
      armor: 0,
      color: "#c084fc",
      accent: "#581c87",
      healer: true,
      tag: "群体治疗",
      desc: "周期性为周围友军回复 20 点生命，续航核心"
    },
    sapper: {
      id: "sapper",
      name: "爆破地精",
      short: "爆破",
      icon: "💣",
      cost: 26,
      hp: 95,
      speed: 74,
      r: 11,
      armor: 0,
      color: "#f87171",
      accent: "#7f1d1d",
      stunOnDeath: true,
      stunRadius: 118,
      stunDur: 2.6,
      tag: "自爆瘫痪",
      desc: "阵亡时引爆，使周围 118px 内防御塔瘫痪 2.6 秒"
    }
  };

  const TOWER_TYPES = {
    arrow: {
      id: "arrow",
      name: "箭塔",
      short: "箭塔",
      range: 138,
      dmg: 18,
      cd: 0.56,
      color: "#facc15",
      dark: "#854d0e",
      splash: 0,
      slow: 0,
      chain: 0,
      desc: "攻速快、单体点射。可用重甲盾兽人、暗影蝠群或幽影行者克制。"
    },
    frost: {
      id: "frost",
      name: "冰霜塔",
      short: "冰塔",
      range: 132,
      dmg: 10,
      cd: 0.92,
      color: "#38bdf8",
      dark: "#075985",
      splash: 44,
      slow: 0.52,
      chain: 0,
      desc: "范围减速 50%（2 秒）。火焰精灵可完全免疫减速。"
    },
    cannon: {
      id: "cannon",
      name: "重炮塔",
      short: "重炮",
      range: 148,
      dmg: 38,
      cd: 1.58,
      color: "#f87171",
      dark: "#7f1d1d",
      splash: 58,
      slow: 0,
      chain: 0,
      desc: "大范围高伤溅射，克制脆皮扎堆。建议调为「分散」间隔或开暗影护盾。"
    },
    laser: {
      id: "laser",
      name: "圣光塔",
      short: "圣光",
      range: 154,
      dmg: 28,
      cd: 0.85,
      color: "#e879f9",
      dark: "#701a75",
      splash: 0,
      slow: 0,
      chain: 0,
      desc: "超远射程、高单体光束伤害。适合暗影蝠群闪避、幽影潜行或爆破瘫痪。"
    },
    tesla: {
      id: "tesla",
      name: "雷电塔",
      short: "雷电",
      range: 140,
      dmg: 16,
      cd: 0.95,
      color: "#2dd4bf",
      dark: "#115e59",
      splash: 0,
      slow: 0,
      chain: 3,
      desc: "连锁闪电同时弹射 3 名目标，克制人海。可用「分散」间隔或盾兽人+巫妖硬抗。"
    }
  };

  const SKILLS = {
    smoke: { id: "smoke", name: "烟雾弹", cd: 9.0, dur: 3.6, radius: 96 },
    rage: { id: "rage", name: "狂暴药剂", cd: 11.0, dur: 4.2 },
    shield: { id: "shield", name: "暗影护盾", cd: 12.0, dur: 4.5, amount: 48 }
  };

  const CADENCES = {
    tight: { id: "tight", label: "紧凑", interval: 0.28, desc: "0.28s 密集冲锋，压制单体塔" },
    normal: { id: "normal", label: "标准", interval: 0.44, desc: "0.44s 均衡队列推进" },
    spread: { id: "spread", label: "分散", interval: 0.68, desc: "0.68s 拉开间距，克制重炮与雷电" }
  };

  const TECHS = [
    { id: "budget", stars: 3, icon: "💎", name: "魔晶回收", desc: "每关初始魔晶预算 +15（无尽模式同样生效）" },
    { id: "boots", stars: 6, icon: "👢", name: "疾行军靴", desc: "所有魔物基础移动速度 +10%" },
    { id: "smokePlus", stars: 10, icon: "💨", name: "浓烟配方", desc: "烟雾弹覆盖半径 +22px，致盲时长 +0.8 秒" },
    { id: "cooldown", stars: 15, icon: "⚡", name: "魔药速酿", desc: "狂暴药剂与暗影护盾冷却时间 -2.0 秒" },
    { id: "dread", stars: 20, icon: "👑", name: "魔王威压", desc: "所有敌方防御塔攻击间隔 +10%（攻速降低）" }
  ];

  const LEVELS = [
    {
      name: "第 1 关 · 哨所试探",
      budget: 110,
      goal: 5,
      tip: "先派 1~2 只重甲盾兽人顶在最前，后面紧跟哥布林斥候或母体史莱姆；拖拽队列芯片可随时调整站位顺序！",
      lanes: [
        { name: "中路", pts: [{ x: 42, y: 230 }, { x: 255, y: 230 }, { x: 460, y: 150 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "arrow", x: 255, y: 145 },
        { type: "arrow", x: 465, y: 255 }
      ]
    },
    {
      name: "第 2 关 · 冰火分岔",
      budget: 145,
      goal: 6,
      tip: "上路有冰霜塔守卫，派免疫减速的火焰精灵领跑；下路有重炮塔，调为「分散」出兵间隔可大幅减少溅射战损。",
      lanes: [
        { name: "上路（冰塔）", pts: [{ x: 42, y: 230 }, { x: 195, y: 100 }, { x: 545, y: 100 }, { x: 708, y: 230 }] },
        { name: "下路（重炮）", pts: [{ x: 42, y: 230 }, { x: 195, y: 360 }, { x: 545, y: 360 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 310, y: 155 },
        { type: "arrow", x: 475, y: 155 },
        { type: "cannon", x: 375, y: 298 }
      ]
    },
    {
      name: "第 3 关 · 双门夹击",
      budget: 175,
      goal: 8,
      tip: "上下两座魔门同时出兵可分散中路重炮火力！在交汇处投掷烟雾弹可同时致盲多座防御塔。",
      lanes: [
        { name: "北门", pts: [{ x: 42, y: 135 }, { x: 345, y: 135 }, { x: 545, y: 230 }, { x: 708, y: 230 }] },
        { name: "南门", pts: [{ x: 42, y: 325 }, { x: 345, y: 325 }, { x: 545, y: 230 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "cannon", x: 265, y: 230 },
        { type: "frost", x: 455, y: 148 },
        { type: "arrow", x: 558, y: 312 }
      ]
    },
    {
      name: "第 4 关 · 圣光走廊",
      budget: 215,
      goal: 9,
      tip: "圣光塔单发伤害高，试试新兵种「幽影行者」半血相位潜行穿塔，或用暗影蝠群闪避突围！",
      lanes: [
        { name: "上路", pts: [{ x: 42, y: 230 }, { x: 185, y: 88 }, { x: 560, y: 88 }, { x: 708, y: 230 }] },
        { name: "中路", pts: [{ x: 42, y: 230 }, { x: 375, y: 230 }, { x: 708, y: 230 }] },
        { name: "下路", pts: [{ x: 42, y: 230 }, { x: 185, y: 372 }, { x: 560, y: 372 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "laser", x: 340, y: 152 },
        { type: "frost", x: 340, y: 308 },
        { type: "cannon", x: 525, y: 162 },
        { type: "arrow", x: 525, y: 298 }
      ]
    },
    {
      name: "第 5 关 · 雷霆峡湾",
      budget: 240,
      goal: 10,
      tip: "雷电塔可连锁弹射 3 个目标！切忌纯哥布林扎堆，切换为「分散」出兵间隔并配盾兽人+巫妖稳步推进。",
      lanes: [
        { name: "上弯道", pts: [{ x: 42, y: 145 }, { x: 240, y: 90 }, { x: 470, y: 145 }, { x: 708, y: 230 }] },
        { name: "下弯道", pts: [{ x: 42, y: 315 }, { x: 240, y: 370 }, { x: 470, y: 315 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "tesla", x: 265, y: 180 },
        { type: "tesla", x: 265, y: 280 },
        { type: "frost", x: 465, y: 230 },
        { type: "laser", x: 580, y: 150, elite: true }
      ]
    },
    {
      name: "第 6 关 · 十字火力网",
      budget: 270,
      goal: 11,
      tip: "中央交叉点由精英重炮与雷电守卫。派爆破地精冲入中心瘫痪塔群，再开启狂暴药剂全军突进！",
      lanes: [
        { name: "上翼", pts: [{ x: 42, y: 230 }, { x: 170, y: 80 }, { x: 550, y: 80 }, { x: 708, y: 230 }] },
        { name: "中锋", pts: [{ x: 42, y: 230 }, { x: 260, y: 192 }, { x: 480, y: 268 }, { x: 708, y: 230 }] },
        { name: "南翼", pts: [{ x: 42, y: 230 }, { x: 170, y: 380 }, { x: 550, y: 380 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 250, y: 122 },
        { type: "cannon", x: 380, y: 168, elite: true },
        { type: "laser", x: 380, y: 298 },
        { type: "tesla", x: 540, y: 152 },
        { type: "cannon", x: 540, y: 308 }
      ]
    },
    {
      name: "第 7 关 · 冰霜要塞",
      budget: 295,
      goal: 12,
      tip: "双冰塔配合精英圣光塔会死死拖住慢速单位。火焰精灵、幽影行者与暗影蝠群是高速破局关键。",
      lanes: [
        { name: "北雪径", pts: [{ x: 42, y: 120 }, { x: 260, y: 120 }, { x: 390, y: 230 }, { x: 560, y: 120 }, { x: 708, y: 230 }] },
        { name: "南雪径", pts: [{ x: 42, y: 340 }, { x: 260, y: 340 }, { x: 390, y: 230 }, { x: 560, y: 340 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 225, y: 230 },
        { type: "laser", x: 325, y: 125, elite: true },
        { type: "laser", x: 325, y: 335, elite: true },
        { type: "frost", x: 515, y: 230 },
        { type: "cannon", x: 615, y: 230 }
      ]
    },
    {
      name: "第 8 关 · 圣殿终局",
      budget: 340,
      goal: 15,
      tip: "终极防线集齐全部五类防御塔与多座精英塔！三路分兵、爆破瘫痪与三大技能连招齐发，一举攻陷主城！",
      lanes: [
        { name: "北突击", pts: [{ x: 42, y: 110 }, { x: 220, y: 78 }, { x: 530, y: 78 }, { x: 708, y: 230 }] },
        { name: "中决战", pts: [{ x: 42, y: 230 }, { x: 250, y: 230 }, { x: 470, y: 230 }, { x: 708, y: 230 }] },
        { name: "南突击", pts: [{ x: 42, y: 350 }, { x: 220, y: 382 }, { x: 530, y: 382 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "arrow", x: 215, y: 155 },
        { type: "frost", x: 215, y: 305 },
        { type: "tesla", x: 365, y: 145, elite: true },
        { type: "cannon", x: 365, y: 315, elite: true },
        { type: "laser", x: 525, y: 155, elite: true },
        { type: "tesla", x: 525, y: 305 }
      ]
    }
  ];

  // Deterministic procedural generator for Endless Siege mode
  const ENDLESS_TEMPLATES = [
    {
      lanes: [
        { name: "北线", pts: [{ x: 42, y: 130 }, { x: 280, y: 95 }, { x: 520, y: 135 }, { x: 708, y: 230 }] },
        { name: "南线", pts: [{ x: 42, y: 330 }, { x: 280, y: 365 }, { x: 520, y: 325 }, { x: 708, y: 230 }] }
      ],
      slots: [
        { x: 235, y: 175 }, { x: 235, y: 285 }, { x: 390, y: 150 },
        { x: 390, y: 310 }, { x: 545, y: 230 }, { x: 390, y: 230 }, { x: 595, y: 145 }
      ]
    },
    {
      lanes: [
        { name: "上翼", pts: [{ x: 42, y: 230 }, { x: 185, y: 85 }, { x: 545, y: 85 }, { x: 708, y: 230 }] },
        { name: "中锋", pts: [{ x: 42, y: 230 }, { x: 375, y: 230 }, { x: 708, y: 230 }] },
        { name: "下翼", pts: [{ x: 42, y: 230 }, { x: 185, y: 375 }, { x: 545, y: 375 }, { x: 708, y: 230 }] }
      ],
      slots: [
        { x: 270, y: 152 }, { x: 270, y: 308 }, { x: 425, y: 152 },
        { x: 425, y: 308 }, { x: 555, y: 162 }, { x: 555, y: 298 }, { x: 350, y: 112 }
      ]
    },
    {
      lanes: [
        { name: "上折道", pts: [{ x: 42, y: 120 }, { x: 250, y: 120 }, { x: 385, y: 230 }, { x: 555, y: 120 }, { x: 708, y: 230 }] },
        { name: "下折道", pts: [{ x: 42, y: 340 }, { x: 250, y: 340 }, { x: 385, y: 230 }, { x: 555, y: 340 }, { x: 708, y: 230 }] }
      ],
      slots: [
        { x: 215, y: 230 }, { x: 325, y: 125 }, { x: 325, y: 335 },
        { x: 515, y: 230 }, { x: 612, y: 230 }, { x: 455, y: 135 }, { x: 455, y: 325 }
      ]
    }
  ];

  function generateEndlessLevel(waveNum) {
    let s = (waveNum * 7919 + 1337) % 2147483647;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    const tpl = ENDLESS_TEMPLATES[(waveNum - 1) % ENDLESS_TEMPLATES.length];
    const towerPool = ["arrow", "frost", "cannon", "laser", "tesla"];
    const towerCount = Math.min(tpl.slots.length, 3 + Math.floor((waveNum + 1) / 2));
    const shuffledSlots = tpl.slots.slice().sort(() => rand() - 0.5).slice(0, towerCount);

    const towers = shuffledSlots.map((pos, i) => {
      const type = towerPool[Math.floor(rand() * towerPool.length)];
      const eliteChance = Math.min(0.65, Math.max(0, (waveNum - 2) * 0.14));
      return { type, x: pos.x, y: pos.y, elite: rand() < eliteChance || (waveNum >= 5 && i === 0) };
    });

    const budget = 170 + waveNum * 28;
    const goal = 7 + waveNum;
    return {
      name: `无尽试炼 · 第 ${waveNum} 波`,
      budget,
      goal,
      isEndless: true,
      waveNum,
      tip: `无尽第 ${waveNum} 波：敌方部署了 ${towerCount} 座防御塔（含 ${towers.filter((t) => t.elite).length} 座精英塔），根据塔型灵活调整出兵间隔与克制兵种！`,
      lanes: tpl.lanes,
      towers
    };
  }

  window.VL_DATA = { UNITS, TOWER_TYPES, SKILLS, CADENCES, TECHS, LEVELS, generateEndlessLevel };
})();
