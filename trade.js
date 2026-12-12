/* Six-month trade agreements. One contract uses the cabinet's monthly policy slot. */
(() => {
  'use strict';
  const TERM = 6;
  const MAX_CONTRACTS = 3;
  const round = (n) => Math.round(n * 10) / 10;
  const active = (state) =>
    Object.entries(state.trade || {}).filter(
      ([, t]) =>
        t &&
        Number.isInteger(t.starts) &&
        t.starts <= state.turn &&
        t.starts + TERM > state.turn &&
        Number.isFinite(t.monthly) &&
        t.monthly > 0 &&
        t.monthly <= 10
    );
  function offer(state, partner) {
    const country = window.ATLAS_SIM.getCountry(partner);
    const existing = active(state).find(([code]) => code === partner);
    const income = round(1.8 + ((country.initial?.industry || 30) + state.industry) / 58);
    const cost = Math.round(income * 3 + 1);
    let reason = '';
    if (existing) reason = `商约有效，剩余 ${existing[1].starts + TERM - state.turn} 个月`;
    else if (state.actionUsed) reason = '本月国策名额已用，可在下月签约';
    else if (active(state).length >= MAX_CONTRACTS) reason = '现有三项商约，需等待一项到期';
    else if (state.treasury < cost) reason = `设立商约需要 ${cost} 国库`;
    return {
      ok: !reason && partner !== state.player,
      reason,
      cost,
      income,
      existing: existing?.[1],
    };
  }
  function sign(state, partner) {
    const proposed = offer(state, partner);
    if (!proposed.ok) return { ok: false, message: proposed.reason || '请选择其他国家' };
    const current = Object.fromEntries(active(state));
    current[partner] = { starts: state.turn, monthly: proposed.income };
    state.trade = current;
    state.treasury = Math.round((state.treasury - proposed.cost) * 100) / 100;
    state.actionUsed = 'trade-' + partner;
    const short = window.ATLAS_SIM.getCountry(partner).short;
    const date = `${state.year}-${String(state.month).padStart(2, '0')}`;
    state.termInvestments = (state.termInvestments || 0) + 1;
    state.log.push({
      date,
      kind: 'trade',
      title: `与${short}签订商约`,
      text: `设立费用 ${proposed.cost}，本月起六个月内，每月贸易收入 +${proposed.income}。`,
      effects: { treasury: -proposed.cost },
    });
    return { ok: true, message: `与${short}的六个月商约已生效。` };
  }
  function income(state) {
    return round(active(state).reduce((total, [, t]) => total + t.monthly, 0));
  }
  window.ATLAS_TRADE = { active, offer, sign, income, term: TERM };
})();
