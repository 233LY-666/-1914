/* Simplified political economy for Jiyuan 1914.
 * Three goods — grain, steel, munitions — produced monthly from industry and
 * development, consumed by the population, the factories and the army.
 * Stocks never kill the run: shortages bite support, readiness and growth.
 */
(() => {
  'use strict';
  const round = (n) => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const CAP = 200;
  const LOW = 8; // below this a good counts as short
  const sim = () => window.ATLAS_SIM;

  const GOODS = [
    { id: 'grain', label: '粮食', note: '人口口粮' },
    { id: 'steel', label: '钢铁', note: '工业与铁路' },
    { id: 'supplies', label: '军需', note: '部队消耗' },
  ];

  const STANCES = [
    { id: 'civil', label: '民生优先', note: '粮食与钢铁 +20%，军需 −20%' },
    { id: 'balanced', label: '均衡安排', note: '三类物资按常规产出' },
    { id: 'military', label: '军工优先', note: '军需 +30%，粮食与钢铁 −15%' },
  ];

  function blank() {
    return { stock: { grain: 40, steel: 30, supplies: 30 }, stance: 'balanced', last: null, shortages: [] };
  }
  function ensure(state) {
    if (!state.economy || typeof state.economy !== 'object') state.economy = blank();
    const eco = state.economy;
    if (!eco.stock) eco.stock = { grain: 40, steel: 30, supplies: 30 };
    for (const good of GOODS) if (!Number.isFinite(eco.stock[good.id])) eco.stock[good.id] = 30;
    if (!STANCES.some((s) => s.id === eco.stance)) eco.stance = 'balanced';
    return eco;
  }

  function setStance(state, id) {
    const eco = ensure(state);
    if (!STANCES.some((s) => s.id === id)) return { ok: false, message: '没有这种生产方针。' };
    if (eco.stance === id) return { ok: false, message: '当前已是这个方针。' };
    eco.stance = id;
    return { ok: true, message: `生产方针改为「${STANCES.find((s) => s.id === id).label}」。` };
  }

  function provincesOf(state, code) {
    const regions = window.ATLAS_GEOGRAPHY?.regions || [];
    return regions.filter((r) => (state.owners[r.id] || r.owner) === code).length;
  }

  function divisionsOf(state, code) {
    const war = state.war;
    if (!war?.armies) return 0;
    return Object.values(war.armies)
      .filter((a) => a.owner === code)
      .reduce((n, a) => n + a.divisions, 0);
  }

  /** Monthly production and consumption for the player's country. */
  function balance(state) {
    const eco = ensure(state);
    const industry = Number(state.industry) || 0;
    const development = Number(state.development) || 0;
    const provinces = provincesOf(state, state.player);
    const divisions = divisionsOf(state, state.player);
    const atWar = Array.isArray(state.war?.active?.[state.player]) && state.war.active[state.player].length > 0;

    const mod = { civil: { grain: 1.2, steel: 1.2, supplies: 0.8 }, balanced: { grain: 1, steel: 1, supplies: 1 }, military: { grain: 0.85, steel: 0.85, supplies: 1.3 } }[eco.stance];

    const production = {
      grain: round((4 + development * 0.05 + provinces * 0.02) * mod.grain),
      steel: round(industry * 0.09 * mod.steel),
      supplies: round(industry * 0.12 * mod.supplies),
    };
    const consumption = {
      grain: round(3 + provinces * 0.05),
      steel: round(industry * 0.05),
      supplies: round(divisions * 0.14 + (atWar ? 2 : 0)),
    };
    const net = {};
    for (const good of GOODS) net[good.id] = round(production[good.id] - consumption[good.id]);
    return { production, consumption, net, provinces, divisions, atWar };
  }

  /** Readiness multiplier for combat: an army without munitions fights worse. */
  function readiness(state) {
    const eco = ensure(state);
    const b = balance(state);
    const need = Math.max(1, b.consumption.supplies * 2);
    const ratio = clamp(eco.stock.supplies / need, 0, 1);
    return round(clamp(0.72 + ratio * 0.36, 0.72, 1.08));
  }

  /** Applied once per month, after the player's own orders. */
  function monthly(state) {
    const eco = ensure(state);
    const b = balance(state);
    const shortages = [];
    for (const good of GOODS) {
      const next = eco.stock[good.id] + b.net[good.id];
      eco.stock[good.id] = round(clamp(next, 0, CAP));
      if (eco.stock[good.id] < LOW) shortages.push(good.id);
    }
    eco.shortages = shortages;
    eco.last = { ...b, date: `${state.year}-${String(state.month).padStart(2, '0')}` };
    return { ...b, shortages };
  }

  /** Shortage consequences, expressed as effects the caller can apply. */
  function penalties(state) {
    const eco = ensure(state);
    const out = {};
    if (eco.shortages.includes('grain')) out.support = -1.2;
    if (eco.shortages.includes('steel')) out.industry = -0.3;
    return out;
  }

  function status(state) {
    const eco = ensure(state);
    const b = balance(state);
    return {
      stock: { ...eco.stock },
      stance: eco.stance,
      stances: STANCES,
      shortages: [...(eco.shortages || [])],
      production: b.production,
      consumption: b.consumption,
      net: b.net,
      readiness: readiness(state),
      low: LOW,
      cap: CAP,
    };
  }

  window.ATLAS_ECONOMY = {
    goods: GOODS,
    stances: STANCES,
    ensure,
    setStance,
    balance,
    readiness,
    monthly,
    penalties,
    status,
  };
})();
