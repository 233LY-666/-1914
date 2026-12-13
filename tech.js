/* Tech tree for Jiyuan 1914 — deliberately not a "research points" system.
 * Each branch is a chain of cabinet decisions: you still spend one action per
 * month, but now the order matters and later nodes unlock by year and heritage.
 */
(() => {
  'use strict';

  const round = (n) => Math.round(n * 100) / 100;
  const sim = () => window.ATLAS_SIM;

  // bonus keys understood by the rest of the game
  // incomeMul / attackMul / defenceMul / recruitDiscount are additive fractions;
  // supplyBonus is supply points recovered per month; supportDrift / developmentDrift
  // are monthly nudges.
  const BRANCHES = [
    {
      id: 'transport',
      label: '铁路运输',
      note: '补给与调动',
      nodes: [
        {
          id: 'railway',
          label: '修建货运支线',
          year: 1914,
          requires: null,
          cost: 18,
          effects: { industry: 2, development: 2 },
          bonus: { supplyBonus: 3 },
          text: '把煤矿、农场与车站接通。',
        },
        {
          id: 'military-rail',
          label: '军用铁路调度',
          year: 1915,
          requires: 'railway',
          cost: 22,
          effects: { industry: 1, development: 1.5 },
          bonus: { supplyBonus: 6 },
          text: '为军列优先排点，前线补给恢复更快。',
        },
        {
          id: 'logistics-corps',
          label: '后勤兵站体系',
          year: 1916,
          requires: 'military-rail',
          cost: 30,
          effects: { industry: 1, support: 0.5 },
          bonus: { supplyBonus: 10, defenceMul: 0.05 },
          text: '沿线设兵站与仓库，守方更耐打。',
        },
      ],
    },
    {
      id: 'industry',
      label: '工业产能',
      note: '财政与兵员',
      nodes: [
        {
          id: 'industrial-contracts',
          label: '订购国产机床',
          year: 1914,
          requires: null,
          cost: 14,
          effects: { industry: 3.5, support: -1 },
          bonus: { incomeMul: 0.03 },
          text: '把公共订单交给国内工场。',
        },
        {
          id: 'machine-standard',
          label: '机床标准化',
          year: 1915,
          requires: 'industrial-contracts',
          cost: 26,
          effects: { industry: 1.5, development: 0.5 },
          bonus: { incomeMul: 0.06, recruitDiscount: 0.15 },
          text: '统一量具与零件规格，征召更省钱。',
        },
        {
          id: 'ammunition-works',
          label: '弹药量产',
          year: 1916,
          requires: 'machine-standard',
          cost: 34,
          effects: { industry: 2 },
          bonus: { attackMul: 0.08, incomeMul: 0.04 },
          text: '炮弹供应稳定，进攻更有底气。',
        },
      ],
    },
    {
      id: 'education',
      label: '教育与技术',
      note: '发展与社会',
      nodes: [
        {
          id: 'public-schools',
          label: '增办市镇学堂',
          year: 1914,
          requires: null,
          cost: 11,
          effects: { development: 2.4, support: 0.7 },
          bonus: { developmentDrift: 0.2 },
          text: '拨款支付教师薪金。',
        },
        {
          id: 'technical-school',
          label: '技术学校',
          year: 1915,
          requires: 'public-schools',
          cost: 20,
          effects: { development: 1.8, industry: 0.8 },
          bonus: { developmentDrift: 0.3, attackMul: 0.03 },
          text: '培养技工与测绘员，部队火力协调更好。',
        },
        {
          id: 'research-bureau',
          label: '中央研究局',
          year: 1917,
          requires: 'technical-school',
          cost: 30,
          effects: { development: 2 },
          bonus: { incomeMul: 0.05, attackMul: 0.04 },
          text: '把实验室与兵工署并到一起。',
        },
      ],
    },
    {
      id: 'welfare',
      label: '民生动员',
      note: '民心与配给',
      nodes: [
        {
          id: 'social-relief',
          label: '开办平价粮站',
          year: 1914,
          requires: null,
          cost: 10,
          effects: { support: 3.5, development: 0.2 },
          bonus: { supportDrift: 0.2 },
          text: '补贴面粉与谷物。',
        },
        {
          id: 'ration-board',
          label: '配给委员会',
          year: 1915,
          requires: 'social-relief',
          cost: 18,
          effects: { support: 1.5, development: 0.5 },
          bonus: { supportDrift: 0.35, incomeMul: 0.02 },
          text: '统一发放票证，减少黑市与浪费。',
        },
        {
          id: 'war-economy',
          label: '战时经济动员',
          year: 1916,
          requires: 'ration-board',
          cost: 28,
          effects: { industry: 1, support: -0.5 },
          bonus: { incomeMul: 0.08, supportDrift: -0.1 },
          text: '全面管制物价与原料，财政更宽裕，民意承压。',
        },
      ],
    },
  ];

  const NODES = new Map();
  for (const branch of BRANCHES)
    for (const node of branch.nodes) NODES.set(node.id, { ...node, branch: branch.id, branchLabel: branch.label });

  /** Available / locked / done view for the UI. */
  function status(state) {
    ensure(state);
    const year = state.year;
    return BRANCHES.map((branch) => ({
      id: branch.id,
      label: branch.label,
      note: branch.note,
      nodes: branch.nodes.map((node) => {
        const completed = done(state, node.id);
        const prereq = node.requires ? done(state, node.requires) : true;
        const yearOk = year >= node.year;
        const affordable = state.treasury >= node.cost;
        const stateName = completed
          ? 'done'
          : !prereq || !yearOk
            ? 'locked'
            : affordable
              ? 'ready'
              : 'short';
        const reason = completed
          ? '已完成'
          : !prereq
            ? `需要先完成「${NODES.get(node.requires)?.label || node.requires}」`
            : !yearOk
              ? `${node.year} 年才可推进`
              : !affordable
                ? `需要 ${node.cost} 国库`
                : '可以推进';
        return { ...node, state: stateName, reason };
      }),
    }));
  }

  // Every country keeps its own progress. The player picks nodes by spending a
  // monthly cabinet action; other countries advance on a pace set by industry.
  const TIER_COST = [8, 12, 16];

  function tierIndexOf(node) {
    const branch = BRANCHES.find((b) => b.id === node.branch);
    return branch ? branch.nodes.findIndex((n) => n.id === node.id) : 0;
  }

  function ensureTechs(state) {
    if (!state || typeof state !== 'object') return {};
    if (!state.techs || typeof state.techs !== 'object' || Array.isArray(state.techs)) state.techs = {};
    // migrate the single-country array used by v0.4.0 saves
    if (Array.isArray(state.tech) && state.tech.length) {
      const mine = state.techs[state.player] || [];
      state.techs[state.player] = [...new Set([...mine, ...state.tech])];
      delete state.tech;
    }
    if (!Array.isArray(state.techs[state.player])) state.techs[state.player] = [];
    return state.techs;
  }

  function listFor(state, code) {
    const techs = ensureTechs(state);
    if (!Array.isArray(techs[code])) techs[code] = [];
    return techs[code];
  }
  function doneBy(state, code, id) {
    return listFor(state, code).includes(id);
  }
  function done(state, id) {
    return doneBy(state, state.player, id);
  }
  function isTech(id) {
    return NODES.has(id);
  }

  function nodeOf(id) {
    return NODES.get(id) || null;
  }

  /** Available / locked / done view for the UI. */
  function status(state, code = state.player) {
    ensureTechs(state);
    const year = state.year;
    const mine = listFor(state, code);
    const playerOwned = code === state.player;
    return BRANCHES.map((branch) => ({
      id: branch.id,
      label: branch.label,
      note: branch.note,
      nodes: branch.nodes.map((node) => {
        const completed = mine.includes(node.id);
        const prereq = node.requires ? mine.includes(node.requires) : true;
        const yearOk = year >= node.year;
        const affordable = playerOwned ? state.treasury >= node.cost : true;
        const stateName = completed
          ? 'done'
          : !prereq || !yearOk
            ? 'locked'
            : affordable
              ? 'ready'
              : 'short';
        const reason = completed
          ? '已完成'
          : !prereq
            ? `需要先完成「${NODES.get(node.requires)?.label || node.requires}」`
            : !yearOk
              ? `${node.year} 年才可推进`
              : !affordable
                ? `需要 ${node.cost} 国库`
                : '可以推进';
        return { ...node, state: stateName, reason };
      }),
    }));
  }

  /** Checks that are specific to the tree; the generic cost/action checks stay in simulation. */
  function canTake(state, id) {
    const node = NODES.get(id);
    if (!node) return { ok: false, message: '没有这项技术。' };
    if (done(state, id)) return { ok: false, message: '这项技术已经完成。' };
    if (node.requires && !done(state, node.requires))
      return { ok: false, message: `需要先完成「${NODES.get(node.requires)?.label || node.requires}」。` };
    if (state.year < node.year) return { ok: false, message: `${node.year} 年才可推进这项技术。` };
    return { ok: true, message: '可以推进。' };
  }

  function complete(state, id) {
    const node = NODES.get(id);
    if (!node || done(state, id)) return;
    listFor(state, state.player).push(id);
  }

  /** Sum of passive bonuses for one country. */
  function bonusFor(state, code) {
    const total = {
      incomeMul: 0,
      attackMul: 0,
      defenceMul: 0,
      recruitDiscount: 0,
      supplyBonus: 0,
      supportDrift: 0,
      developmentDrift: 0,
    };
    for (const id of listFor(state, code)) {
      const node = NODES.get(id);
      if (!node?.bonus) continue;
      for (const [key, value] of Object.entries(node.bonus))
        if (key in total) total[key] = round(total[key] + value);
    }
    return total;
  }
  function bonus(state) {
    return bonusFor(state, state.player);
  }

  /** The next node a country could reasonably take, respecting year and heritage.
   *  Countries pick the cheapest unlocked node, so poor powers still crawl forward
   *  on the low tiers instead of stalling behind an expensive branch. */
  function nextNodeFor(state, code) {
    const mine = listFor(state, code);
    const open = [];
    for (const branch of BRANCHES) {
      branch.nodes.forEach((node, index) => {
        if (mine.includes(node.id)) return;
        if (node.requires && !mine.includes(node.requires)) return;
        if (state.year < node.year) return;
        open.push({ node, tier: index });
      });
    }
    if (!open.length) return null;
    open.sort((a, b) => TIER_COST[a.tier] - TIER_COST[b.tier] || a.node.year - b.node.year);
    return open[0];
  }

  /**
   * Monthly research for every country except the player. Pace scales with
   * industry, so industrial powers field new doctrine sooner; small powers
   * crawl and never catch up to the great powers.
   */
  function monthly(state) {
    const techs = ensureTechs(state);
    if (!state.research || typeof state.research !== 'object') state.research = {};
    const regions = window.ATLAS_GEOGRAPHY?.regions || [];
    const owners = [...new Set(regions.map((r) => state.owners[r.id] || r.owner))];
    for (const code of owners) {
      if (!code || code === 'NEUTRAL' || code === state.player) continue;
      const mine = listFor(state, code);
      if (mine.length >= NODES.size) continue;
      const profile = sim().getCountry(code);
      const industry = profile?.initial?.industry ?? 30;
      // A great power should land roughly one node per 4-5 months; a small one
      // takes twice as long. Player still spends a cabinet action on each node.
      const gain = 1.0 + (industry / 100) * 2.2;
      let points = (state.research[code] || 0) + gain;
      let guard = 0;
      while (guard++ < 4) {
        const next = nextNodeFor(state, code);
        if (!next) break;
        const need = TIER_COST[next.tier] ?? 12;
        if (points < need) break;
        mine.push(next.node.id);
        points -= need;
      }
      state.research[code] = round(points);
    }
  }

  /** Action descriptors so the cabinet can treat tech nodes like any other policy. */
  function actionFor(id) {
    const node = NODES.get(id);
    if (!node) return null;
    return {
      id: node.id,
      label: node.label,
      description: node.text,
      cost: node.cost,
      effects: { ...node.effects },
      tech: true,
      year: node.year,
    };
  }

  function countDone(state, code = state.player) {
    return listFor(state, code).filter((id) => NODES.has(id)).length;
  }

  window.ATLAS_TECH = {
    branches: BRANCHES,
    nodes: NODES,
    isTech,
    nodeOf,
    status,
    canTake,
    complete,
    bonus,
    bonusFor,
    listFor,
    doneBy,
    countDone,
    monthly,
    ensureTechs,
    actionFor,
    total: NODES.size,
  };
})();
