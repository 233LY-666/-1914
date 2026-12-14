/* Civ-style governance for Jiyuan 1914.
 * Three policy slots hold "政令卡"; each card trades one thing for another.
 * Public wellbeing is a single visible index that drifts with support and the
 * cards you keep in force, and can tip the country into a golden age or unrest.
 */
(() => {
  'use strict';
  const round = (n) => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const SLOTS = 3;

  const CARDS = [
    {
      id: 'grain-ration',
      label: '粮食配给',
      note: '票证定量供应，人人有份但吃得差',
      effects: { treasury: -1, support: -0.3 },
      wellbeing: 6,
    },
    {
      id: 'public-schools-card',
      label: '义务教育',
      note: '拨款办学，长远受益',
      effects: { treasury: -3, development: 0.4 },
      wellbeing: 3,
    },
    {
      id: 'public-health',
      label: '公共医疗',
      note: '疫病减少，民心安定',
      effects: { treasury: -3, support: 0.5 },
      wellbeing: 8,
    },
    {
      id: 'women-labour',
      label: '妇女就业',
      note: '工厂缺人，让妇女进车间',
      effects: { industry: 0.3, support: -0.2 },
      wellbeing: 2,
    },
    {
      id: 'veterans-pension',
      label: '退伍安置',
      note: '伤残与阵亡家属抚恤',
      effects: { treasury: -2, support: 0.4 },
      wellbeing: 7,
      recruitDiscount: 0.05,
    },
    {
      id: 'war-loan-drive',
      label: '战时公债',
      note: '向国民借钱打仗',
      effects: { treasury: 4, support: -0.4 },
      wellbeing: -5,
    },
    {
      id: 'land-reform',
      label: '土地改革',
      note: '把大地主的田分给农户',
      effects: { support: 0.3, industry: -0.2 },
      wellbeing: 9,
    },
    {
      id: 'union-talks',
      label: '工会协商',
      note: '与工会谈工资与工时',
      effects: { support: 0.6, industry: -0.2 },
      wellbeing: 7,
    },
    {
      id: 'colonial-development',
      label: '殖民地开发',
      note: '修铁路、开矿，收益回流本土',
      effects: { treasury: 3, support: -0.2 },
      wellbeing: -3,
    },
    {
      id: 'press-control',
      label: '新闻管制',
      note: '压住坏消息，代价是民智',
      effects: { support: 0.3, development: -0.2 },
      wellbeing: -6,
    },
  ];
  const BY_ID = new Map(CARDS.map((c) => [c.id, c]));

  function blank() {
    return { slots: new Array(SLOTS).fill(null), wellbeing: 50, era: 'normal', streak: 0, history: [] };
  }
  function ensure(state) {
    if (!state.civics || typeof state.civics !== 'object') state.civics = blank();
    const civ = state.civics;
    if (!Array.isArray(civ.slots) || civ.slots.length !== SLOTS) {
      const old = Array.isArray(civ.slots) ? civ.slots : [];
      civ.slots = Array.from({ length: SLOTS }, (_, i) => old[i] || null);
    }
    civ.slots = civ.slots.map((id) => (BY_ID.has(id) ? id : null));
    if (!Number.isFinite(civ.wellbeing)) civ.wellbeing = 50;
    if (!['normal', 'golden', 'unrest'].includes(civ.era)) civ.era = 'normal';
    if (!Number.isFinite(civ.streak)) civ.streak = 0;
    if (!Array.isArray(civ.history)) civ.history = [];
    return civ;
  }

  function setSlot(state, index, cardId) {
    const civ = ensure(state);
    const slot = Number(index);
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return { ok: false, message: '没有这个政令位。' };
    if (cardId === null || cardId === '') {
      civ.slots[slot] = null;
      return { ok: true, message: '已撤下政令。' };
    }
    const card = BY_ID.get(cardId);
    if (!card) return { ok: false, message: '没有这张政令卡。' };
    const other = civ.slots.findIndex((id, i) => id === cardId && i !== slot);
    if (other >= 0) return { ok: false, message: '同一政令不能重复占据两个位置。' };
    civ.slots[slot] = cardId;
    return { ok: true, message: `已施行「${card.label}」。` };
  }

  /** Sum of the card effects currently in force. */
  function active(state) {
    const civ = ensure(state);
    const cards = civ.slots.map((id) => (id ? BY_ID.get(id) : null)).filter(Boolean);
    const total = { treasury: 0, support: 0, industry: 0, development: 0, wellbeing: 0, recruitDiscount: 0 };
    for (const card of cards) {
      for (const [key, value] of Object.entries(card.effects || {}))
        if (key in total) total[key] = round(total[key] + value);
      total.wellbeing = round(total.wellbeing + (card.wellbeing || 0));
      total.recruitDiscount = round(total.recruitDiscount + (card.recruitDiscount || 0));
    }
    return { cards, total };
  }

  function incomeMul(state) {
    const civ = ensure(state);
    return civ.era === 'golden' ? 0.08 : civ.era === 'unrest' ? -0.08 : 0;
  }
  function recruitDiscount(state) {
    return Math.min(0.3, Math.max(0, active(state).total.recruitDiscount));
  }

  /** Monthly drift: cards apply, wellbeing moves, eras tip at the edges. */
  function monthly(state) {
    const civ = ensure(state);
    const { cards, total } = active(state);
    const effects = { treasury: total.treasury, support: total.support, industry: total.industry, development: total.development };
    // Baseline wellbeing follows the people's mood; cards push it further, and a
    // mean-reversion term stops a lucky streak from parking at 100 forever.
    const cardPull = Math.min(18, total.wellbeing) * 0.15;
    const drift = (Number(state.support) - 55) * 0.05 + cardPull - (civ.wellbeing - 50) * 0.14;
    civ.wellbeing = round(clamp(civ.wellbeing + drift, 0, 100));

    let event = null;
    if (civ.wellbeing >= 72) {
      civ.streak = civ.streak > 0 ? civ.streak + 1 : 1;
      if (civ.streak >= 6 && civ.era !== 'golden') {
        civ.era = 'golden';
        civ.streak = 0;
        event = { kind: 'golden', title: '黄金时代', text: '民生富足，工商与民心同时受益（收入 +8%）。' };
      }
    } else if (civ.wellbeing <= 32) {
      civ.streak = civ.streak < 0 ? civ.streak - 1 : -1;
      if (civ.streak <= -6 && civ.era !== 'unrest') {
        civ.era = 'unrest';
        civ.streak = 0;
        event = { kind: 'unrest', title: '社会动荡', text: '民生凋敝，人心浮动（收入 −8%）。' };
      }
    } else {
      civ.streak = 0;
      if (civ.era !== 'normal') {
        civ.era = 'normal';
        event = { kind: 'normal', title: '恢复常态', text: '社会情绪回到平常水平。' };
      }
    }
    if (cards.length)
      civ.history.push({ date: `${state.year}-${String(state.month).padStart(2, '0')}`, wellbeing: civ.wellbeing, era: civ.era });
    if (civ.history.length > 36) civ.history.shift();
    return { effects, event, wellbeing: civ.wellbeing };
  }

  function status(state) {
    const civ = ensure(state);
    const { cards, total } = active(state);
    const tier =
      civ.wellbeing >= 72 ? '富足' : civ.wellbeing >= 55 ? '安稳' : civ.wellbeing >= 40 ? '温饱' : civ.wellbeing >= 25 ? '困顿' : '民不聊生';
    return {
      slots: civ.slots.map((id, index) => ({ index, card: id ? BY_ID.get(id) : null })),
      cards,
      total,
      wellbeing: civ.wellbeing,
      tier,
      era: civ.era,
      streak: civ.streak,
      incomeMul: incomeMul(state),
      recruits: recruitDiscount(state),
      catalogue: CARDS,
      slotsCount: SLOTS,
    };
  }

  window.ATLAS_CIVICS = {
    cards: CARDS,
    slots: SLOTS,
    ensure,
    setSlot,
    active,
    monthly,
    status,
    incomeMul,
    recruitDiscount,
  };
})();
