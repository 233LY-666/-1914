/* Division templates for Jiyuan 1914.
 * A corps is raised to a template; the template sets its punch, its resilience
 * and what it costs to put in the field. Switching templates later is allowed
 * but costs treasury, so the choice matters early.
 */
(() => {
  'use strict';
  const round = (n) => Math.round(n * 10) / 10;

  const TEMPLATES = [
    {
      id: 'infantry',
      label: '步兵师',
      note: '标准编制，便宜、稳妥',
      attackMul: 0,
      defenceMul: 0.04,
      upco: 1,
      costExtra: 0,
      upkeepMul: 1,
      divisions: 6,
    },
    {
      id: 'artillery',
      label: '炮兵师',
      note: '攻坚有力，守备稍弱，吃补给',
      attackMul: 0.16,
      defenceMul: -0.05,
      upco: 1.25,
      costExtra: 6,
      upkeepMul: 1.2,
      divisions: 5,
    },
    {
      id: 'guard',
      label: '近卫师',
      note: '精锐，攻守均衡但昂贵',
      attackMul: 0.08,
      defenceMul: 0.1,
      upco: 1.1,
      costExtra: 9,
      upkeepMul: 1.35,
      divisions: 4,
    },
    {
      id: 'garrison',
      label: '守备师',
      note: '专守阵地，进攻乏力',
      attackMul: -0.12,
      defenceMul: 0.2,
      upco: 0.8,
      costExtra: -3,
      upkeepMul: 0.8,
      divisions: 7,
    },
  ];
  const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

  function of(id) {
    return BY_ID.get(id) || TEMPLATES[0];
  }

  /** Raise a new corps under a template; returns the division count it brings. */
  function divisionsFor(templateId, base) {
    const tpl = of(templateId);
    return Math.max(3, Math.round(base * (tpl.divisions / 6)));
  }

  function costFor(templateId, baseCost) {
    return Math.max(4, baseCost + (of(templateId).costExtra || 0));
  }

  /** Switch an existing corps to another template for a fee.
   *  The same men are reorganised, so the division count follows the new
   *  establishment: seven garrison divisions become four guard divisions.
   *  Without this the cheap template would be a free upgrade path. */
  function retrain(state, army, templateId) {
    if (!BY_ID.has(templateId)) return { ok: false, message: '没有这种编制。' };
    if (army.template === templateId) return { ok: false, message: '该军团已是这种编制。' };
    const from = of(army.template);
    const to = of(templateId);
    const fee = Math.max(4, Math.round((to.costExtra || 0) + 8));
    if (state.treasury < fee) return { ok: false, message: `整编需要 ${fee} 国库。` };
    const before = army.divisions;
    const after = Math.max(1, Math.round((before * to.divisions) / from.divisions));
    state.treasury = Math.round((state.treasury - fee) * 100) / 100;
    army.template = templateId;
    army.divisions = after;
    army.morale = Math.max(20, round((army.morale || 60) - 8));
    const shift = after === before ? '' : `兵力由 ${before} 师调整为 ${after} 师。`;
    return { ok: true, message: `${army.name}整编为${to.label}。${shift}`, fee, before, after };
  }

  function bonusOf(army) {
    const tpl = of(army?.template);
    return { attackMul: tpl.attackMul, defenceMul: tpl.defenceMul, upkeepMul: tpl.upkeepMul, label: tpl.label };
  }

  function status() {
    return TEMPLATES.map((t) => ({ ...t }));
  }

  window.ATLAS_TEMPLATES = { templates: TEMPLATES, of, divisionsFor, costFor, retrain, bonusOf, status, round };
})();
