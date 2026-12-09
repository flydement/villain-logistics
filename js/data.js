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
      stunRadius: 115,
      stunDur: 2.6,
      tag: "自爆瘫痪",
      desc: "阵亡时引爆，使周围 115px 内防御塔瘫痪 2.6 秒"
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
      desc: "攻速快、单体点射。可用重甲盾兽人或暗影蝠群克制。"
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
      desc: "大范围高伤溅射，克制脆皮扎堆。建议用暗影护盾或分散波次。"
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
      desc: "超远射程、高单体光束伤害。适合暗影蝠群闪避或爆破地精瘫痪。"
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
      desc: "连锁闪电同时弹射 3 名目标，克制人海。可用盾兽人+巫妖硬抗。"
    }
  };

  const SKILLS = {
    smoke: { id: "smoke", name: "烟雾弹", cd: 9.0, dur: 3.6, radius: 96 },
    rage: { id: "rage", name: "狂暴药剂", cd: 11.0, dur: 4.2 },
    shield: { id: "shield", name: "暗影护盾", cd: 12.0, dur: 4.5, amount: 48 }
  };

  const LEVELS = [
    {
      name: "第 1 关 · 哨所试探",
      budget: 110,
      goal: 5,
      tip: "先派 1~2 只重甲盾兽人顶在最前，后面紧跟哥布林斥候或母体史莱姆即可轻松突破！",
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
      tip: "上路有冰霜塔守卫，派免疫减速的火焰精灵领跑；下路有重炮塔，可用暗影护盾抗住溅射。",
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
      tip: "上下两座魔门同时出兵可分散中路重炮火力！在交汇处投掷烟雾弹可同时致盲多座塔。",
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
      tip: "圣光塔射程远、单发伤害高，暗影蝠群的高闪避或爆破地精自爆瘫痪能大幅降低战损。",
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
      tip: "新敌人【雷电塔】可连锁弹射 3 个目标！切忌纯哥布林扎堆，用盾兽人+祭司巫妖稳步推进，或分路进军。",
      lanes: [
        { name: "上弯道", pts: [{ x: 42, y: 145 }, { x: 240, y: 90 }, { x: 470, y: 145 }, { x: 708, y: 230 }] },
        { name: "下弯道", pts: [{ x: 42, y: 315 }, { x: 240, y: 370 }, { x: 470, y: 315 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "tesla", x: 265, y: 180 },
        { type: "tesla", x: 265, y: 280 },
        { type: "frost", x: 465, y: 230 },
        { type: "laser", x: 580, y: 150 }
      ]
    },
    {
      name: "第 6 关 · 十字火力网",
      budget: 270,
      goal: 11,
      tip: "中央交叉点覆盖了重炮与雷电。先派爆破地精冲入中心瘫痪塔群，再开启狂暴药剂全军突进！",
      lanes: [
        { name: "上翼", pts: [{ x: 42, y: 230 }, { x: 170, y: 80 }, { x: 550, y: 80 }, { x: 708, y: 230 }] },
        { name: "中锋", pts: [{ x: 42, y: 230 }, { x: 260, y: 192 }, { x: 480, y: 268 }, { x: 708, y: 230 }] },
        { name: "南翼", pts: [{ x: 42, y: 230 }, { x: 170, y: 380 }, { x: 550, y: 380 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 250, y: 122 },
        { type: "cannon", x: 380, y: 168 },
        { type: "laser", x: 380, y: 298 },
        { type: "tesla", x: 540, y: 152 },
        { type: "cannon", x: 540, y: 308 }
      ]
    },
    {
      name: "第 7 关 · 冰霜要塞",
      budget: 295,
      goal: 12,
      tip: "双冰塔配合双圣光塔会死死拖住慢速单位。火焰精灵、暗影蝠群配合母体史莱姆是破局关键。",
      lanes: [
        { name: "北雪径", pts: [{ x: 42, y: 120 }, { x: 260, y: 120 }, { x: 390, y: 230 }, { x: 560, y: 120 }, { x: 708, y: 230 }] },
        { name: "南雪径", pts: [{ x: 42, y: 340 }, { x: 260, y: 340 }, { x: 390, y: 230 }, { x: 560, y: 340 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "frost", x: 225, y: 230 },
        { type: "laser", x: 325, y: 125 },
        { type: "laser", x: 325, y: 335 },
        { type: "frost", x: 515, y: 230 },
        { type: "cannon", x: 615, y: 230 }
      ]
    },
    {
      name: "第 8 关 · 圣殿终局",
      budget: 340,
      goal: 15,
      tip: "终极防线集齐全部五类防御塔！善用三路分兵、爆破瘫痪与三大战术技能连招，一举攻陷主城！",
      lanes: [
        { name: "北突击", pts: [{ x: 42, y: 110 }, { x: 220, y: 78 }, { x: 530, y: 78 }, { x: 708, y: 230 }] },
        { name: "中决战", pts: [{ x: 42, y: 230 }, { x: 250, y: 230 }, { x: 470, y: 230 }, { x: 708, y: 230 }] },
        { name: "南突击", pts: [{ x: 42, y: 350 }, { x: 220, y: 382 }, { x: 530, y: 382 }, { x: 708, y: 230 }] }
      ],
      towers: [
        { type: "arrow", x: 215, y: 155 },
        { type: "frost", x: 215, y: 305 },
        { type: "tesla", x: 365, y: 145 },
        { type: "cannon", x: 365, y: 315 },
        { type: "laser", x: 525, y: 155 },
        { type: "tesla", x: 525, y: 305 }
      ]
    }
  ];

  window.VL_DATA = { UNITS, TOWER_TYPES, SKILLS, LEVELS };
})();
