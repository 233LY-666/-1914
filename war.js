/* Corps-level warfare for Jiyuan 1914.
 * Armies stand in provinces, move along derived land borders, and fight for
 * neighbouring enemy provinces. One battle per army per month; the defender
 * rolls on month end, so the player always sees their own result first.
 */
(() => {
  'use strict';
  const BORDER_TOLERANCE = 0.42;
  const MAX_ARMIES = 6;
  // Frontage is asymmetric on purpose: a defensive line only holds so many
  // troops, while an attacker can mass more before the assault. Concentrating
  // force is therefore the way to break a front.
  const ATTACK_FRONTAGE_CORPS = 3;
  const ATTACK_FRONTAGE_DIVISIONS = 15;
  const DEFEND_FRONTAGE_CORPS = 2;
  const DEFEND_FRONTAGE_DIVISIONS = 10;
  const MIN_WIN_RATIO = 1.05; // power ratio needed to take a province
  const ATTACK_LOSS_BASE = 0.3; // share of a committed corps lost in a typical assault
  const DEFEND_LOSS_BASE = 0.4;
  // Calibrated against the 1914 budgets: even the poorest power can field its
  // opening army without going broke, while a big one pays a visible share.
  const MONTHLY_UPKEEP_PER_DIVISION = 0.1;
  const round = (n) => Math.round(n * 100) / 100;
  const tenth = (n) => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  const sim = () => window.ATLAS_SIM;
  const geo = () => window.ATLAS_GEOGRAPHY;

  let borders = null;
  const neighbours = new Map();
  const regionIndex = new Map();
  const bboxIndex = new Map();

  function loadBorders() {
    if (borders) return borders;
    const source = window.ATLAS_BORDERS;
    borders = new Map();
    for (const [id, list] of (source?.edges || [])) borders.set(id, new Set(list));
    return borders;
  }
  function indexRegions() {
    if (regionIndex.size) return regionIndex;
    for (const region of geo()?.regions || []) regionIndex.set(region.id, region);
    return regionIndex;
  }
  function neighbourList(regionId) {
    loadBorders();
    return borders.get(regionId) ? [...borders.get(regionId)] : [];
  }
  function bboxOf(regionId) {
    if (bboxIndex.has(regionId)) return bboxIndex.get(regionId);
    const region = indexRegions().get(regionId);
    let box = null;
    if (region) {
      const shape = region.geometry;
      const polys = shape.type === 'MultiPolygon' ? shape.coordinates : [shape.coordinates];
      let minX = 180, minY = 90, maxX = -180, maxY = -90;
      for (const poly of polys)
        for (const ring of poly)
          for (const [x, y] of ring) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
      box = [minX, minY, maxX, maxY];
    }
    bboxIndex.set(regionId, box);
    return box;
  }

  function regionOf(state, id) {
    const region = indexRegions().get(id);
    if (!region) return null;
    return { ...region, owner: state.owners[id] || region.owner };
  }
  function ownerOf(state, regionId) {
    const region = indexRegions().get(regionId);
    if (!region) return '';
    return state.owners[regionId] || region.owner;
  }

  /* ---------- terrain ---------- */
  // Small, jagged provinces stand in for mountains and dense country; big open
  // polygons stand in for plains. It is an approximation, and labelled as one.
  const terrainCache = new Map();
  function terrainOf(regionId) {
    if (terrainCache.has(regionId)) return terrainCache.get(regionId);
    const region = indexRegions().get(regionId);
    let value = 1;
    if (region) {
      const shape = region.geometry;
      const polys = shape.type === 'MultiPolygon' ? shape.coordinates : [shape.coordinates];
      let minX = 180, minY = 90, maxX = -180, maxY = -90, vertices = 0;
      for (const poly of polys) {
        for (const ring of poly) {
          vertices += ring.length;
          for (const [x, y] of ring) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      const area = Math.max(0.01, (maxX - minX) * (maxY - minY));
      // jaggedness: many vertices in a small box implies rugged country
      const density = vertices / Math.max(1, area);
      const rough = clamp(Math.log10(1 + density) / 3, 0, 1);
      const small = clamp(1 - Math.log10(1 + area) / 3, 0, 1);
      value = round(1 + 0.3 * rough + 0.18 * small);
    }
    const label = value >= 1.3 ? '山地' : value >= 1.18 ? '丘陵' : value >= 1.08 ? '林地' : '平原';
    const result = { value, label };
    terrainCache.set(regionId, result);
    return result;
  }

  /* ---------- armies ---------- */
  function blank() {
    return { active: {}, armies: {}, used: {}, report: null, casualties: {}, lastBattle: null };
  }
  function ensure(state) {
    if (!state.war || typeof state.war !== 'object') state.war = blank();
    const war = state.war;
    if (!war.armies) war.armies = {};
    if (!war.active) war.active = {};
    if (!war.used) war.used = {};
    if (!war.casualties) war.casualties = {};
    return war;
  }

  function divisionsFor(state, code) {
    const profile = sim().getCountry(code);
    const industry = profile?.initial?.industry ?? 35;
    const support = profile?.initial?.support ?? 50;
    const income = profile?.budget?.income ?? 14;
    const base = 8 + industry / 5 + support / 14 + income / 4;
    const owned = (geo()?.regions || []).filter((r) => ownerOf(state, r.id) === code).length;
    const scale = clamp(1 + Math.log2(1 + owned / 8) * 0.28, 1, 1.7);
    return clamp(Math.round(base * scale), 8, 34);
  }

  function spawn(state, code) {
    const war = ensure(state);
    if (Object.values(war.armies).some((army) => army.owner === code)) return;
    const owned = (geo()?.regions || []).filter((r) => ownerOf(state, r.id) === code);
    if (!owned.length) return;
    const profile = sim().getCountry(code);
    const home =
      (profile?.coords && owned.find((region) => containsPoint(region.id, profile.coords))) || owned[0];
    const homeBox = bboxOf(home.id);
    // Walk the land borders outward from the capital, staying inside the country.
    // Overseas colonies are separated by water, so they never enter this set.
    const mainland = new Set([home.id]);
    const queue = [home.id];
    while (queue.length) {
      const current = queue.shift();
      for (const next of neighbourList(current)) {
        if (mainland.has(next)) continue;
        if (ownerOf(state, next) !== code) continue;
        mainland.add(next);
        queue.push(next);
      }
    }
    const frontier = owned.filter(
      (region) =>
        mainland.has(region.id) &&
        neighbourList(region.id).some((id) => ownerOf(state, id) !== code)
    );
    const scored = (frontier.length ? frontier : [home])
      .map((region) => ({ region, distance: boxDistance(homeBox, bboxOf(region.id)) }))
      .sort((a, b) => a.distance - b.distance);
    const pool = scored.map((entry) => entry.region);
    const homeSlot = pool.includes(home) ? home : pool[0];

    const total = divisionsFor(state, code);
    // Roughly three quarters of the army stands on the metropolitan front.
    const mainCount = clamp(Math.round(pool.length * 1.15) + 1, 2, MAX_ARMIES);
    const mainShare = Math.round(total * 0.78);
    const per = Math.max(2, Math.floor(mainShare / mainCount));
    let remaining = total;
    let index = 0;
    const push = (region, divisions) => {
      if (divisions <= 0 || remaining <= 0) return;
      const take = Math.min(divisions, remaining);
      remaining -= take;
      const id = `${code.toLowerCase()}-${++index}`;
      war.armies[id] = {
        id,
        owner: code,
        name: `${profile?.short || code}第${index}军团`,
        region: region.id,
        divisions: take,
        morale: 80,
        supply: 100,
        template: 'infantry',
      };
    };
    for (let i = 0; i < mainCount; i++) push(pool[i % pool.length] || homeSlot, per);
    // the rest garrison the capital as a reserve
    push(homeSlot, remaining);
  }

  function containsPoint(regionId, point) {
    const box = bboxOf(regionId);
    if (!box) return false;
    return point[0] >= box[0] && point[0] <= box[2] && point[1] >= box[1] && point[1] <= box[3];
  }
  function boxDistance(a, b) {
    if (!a || !b) return 999;
    const dx = Math.max(0, Math.max(a[0] - b[2], b[0] - a[2]));
    const dy = Math.max(0, Math.max(a[1] - b[3], b[1] - a[3]));
    return Math.sqrt(dx * dx + dy * dy);
  }

  function armiesOf(state, code) {
    const war = ensure(state);
    return Object.values(war.armies).filter((army) => army.owner === code);
  }
  function at(state, regionId) {
    const war = ensure(state);
    return Object.values(war.armies).filter((army) => army.region === regionId);
  }
  function divisionsIn(state, regionId) {
    return at(state, regionId).reduce((n, army) => n + army.divisions, 0);
  }

  /* ---------- war state ---------- */
  function atWar(state, a, b) {
    const war = ensure(state);
    return !!(war.active[a]?.includes(b) || war.active[b]?.includes(a));
  }
  function declare(state, a, b) {
    const war = ensure(state);
    if (!a || !b || a === b) return { ok: false, message: '无法对自身或空目标宣战。' };
    if (atWar(state, a, b)) return { ok: false, message: '你们已经在交战。' };
    if (!Object.prototype.hasOwnProperty.call(war.active, a)) war.active[a] = [];
    if (!Object.prototype.hasOwnProperty.call(war.active, b)) war.active[b] = [];
    war.active[a].push(b);
    war.active[b].push(a);
    spawn(state, a);
    spawn(state, b);
    war.manpower = war.manpower || {};
    for (const code of [a, b])
      if (war.manpower[code] == null)
        war.manpower[code] = Math.round(divisionsFor(state, code) * 3);
    return { ok: true, message: `${sim().getCountry(a).short}向${sim().getCountry(b).short}宣战。` };
  }
  function makePeace(state, a, b) {
    const war = ensure(state);
    war.active[a] = (war.active[a] || []).filter((code) => code !== b);
    war.active[b] = (war.active[b] || []).filter((code) => code !== a);
    return { ok: true, message: `${sim().getCountry(a).short}与${sim().getCountry(b).short}停战。` };
  }
  function enemiesOf(state, code) {
    const war = ensure(state);
    return war.active[code] || [];
  }

  /* ---------- front line ---------- */
  /** Own provinces that touch a country we are at war with. */
  function frontLine(state, code = state.player) {
    const enemies = new Set(enemiesOf(state, code));
    if (!enemies.size) return [];
    const regions = geo()?.regions || [];
    const out = [];
    for (const region of regions) {
      if (ownerOf(state, region.id) !== code) continue;
      const touches = neighbourList(region.id).some((id) => enemies.has(ownerOf(state, id)));
      if (touches) out.push(region.id);
    }
    return out;
  }

  /**
   * Balance the front: every front province should hold at least one corps.
   * Surplus corps on a crowded front province are moved to an empty one, one
   * legal step per month. Corps that cannot reach anything this month stay put.
   */
  function holdLine(state, code = state.player) {
    const war = ensure(state);
    const front = new Set(frontLine(state, code));
    if (!front.size) return { ok: false, message: '当前没有陆上接壤的交战国，无法布置战线。', moved: 0, open: 0 };

    const units = Object.values(war.armies).filter((a) => a.owner === code && a.divisions > 0);
    const countAt = (id) => units.filter((a) => a.region === id).length;

    // Provinces with no garrison at all are the goals, in a stable order.
    // Only front provinces reachable overland from our own provinces can be
    // garrisoned; oversea fronts need naval transport and are reported separately.
    const reachable = (from) => {
      const seen = new Set([from]);
      const queue = [from];
      while (queue.length) {
        const current = queue.shift();
        for (const next of neighbourList(current)) {
          if (seen.has(next) || ownerOf(state, next) !== code) continue;
          seen.add(next);
          queue.push(next);
        }
      }
      return seen;
    };
    const homeRegion = units[0]?.region;
    const reach = homeRegion ? reachable(homeRegion) : new Set();
    const openNow = () => [...front].filter((id) => countAt(id) === 0 && reach.has(id));
    const stranded = [...front].filter((id) => countAt(id) === 0 && !reach.has(id));
    let moved = 0;
    for (const goalId of openNow()) {
      const donors = [...front]
        .filter((id) => countAt(id) > 1 && id !== goalId)
        .sort((a, b) => countAt(b) - countAt(a));
      let done = false;
      for (const donorId of donors) {
        const army = units.find((a) => a.region === donorId && !war.used[a.id]);
        if (!army) continue;
        const step = nextStepToward(state, code, donorId, new Set([goalId]), front);
        if (!step) continue;
        army.region = step;
        war.used[army.id] = 'moved';
        moved++;
        done = true;
        break;
      }
      if (!done) continue;
    }

    const open = openNow();
    const strandedNote = stranded.length ? `；另有 ${stranded.length} 个海外前线暂无法派兵` : '';
    if (!moved) {
      return {
        ok: false,
        moved: 0,
        open: open.length,
        stranded: stranded.length,
        message: open.length
          ? `战线仍有 ${open.length} 个省份无人驻守，但本月没有可机动到位的军团${strandedNote}。`
          : stranded.length
            ? `陆路前线已全部驻守${strandedNote}。`
            : '前线各省都已驻军。',
      };
    }
    return {
      ok: true,
      moved,
      open: open.length,
      stranded: stranded.length,
      message: open.length
        ? `${moved} 个军团调整了位置，仍有 ${open.length} 个前线省份空着${strandedNote}。`
        : `${moved} 个军团调整了位置，陆路前线已全部驻守${strandedNote}。`,
    };
  }

  /** One legal step from `from` along own territory toward any goal province. */
  function nextStepToward(state, code, from, goals, front) {
    if (!goals.size) return null;
    const prev = new Map([[from, null]]);
    const queue = [from];
    let goal = null;
    while (queue.length && !goal) {
      const current = queue.shift();
      for (const next of neighbourList(current)) {
        if (prev.has(next) || ownerOf(state, next) !== code) continue;
        prev.set(next, current);
        if (goals.has(next)) {
          goal = next;
          break;
        }
        queue.push(next);
      }
    }
    if (!goal) return null;
    let step = goal;
    while (prev.get(step) !== from && prev.get(step) != null) step = prev.get(step);
    return prev.get(step) === from && step !== from ? step : null;
  }

  /* ---------- orders ---------- */
  function canMove(state, army, regionId) {
    if (!army) return { ok: false, message: '找不到这支部队。' };
    if (state.war.used[army.id]) return { ok: false, message: '该军团本月已经行动。' };
    if (army.region === regionId) return { ok: false, message: '它已经驻在那里。' };
    const neighbours = neighbourList(army.region);
    if (!neighbours.includes(regionId))
      return { ok: false, message: '只能移动到相邻地区。' };
    const target = ownerOf(state, regionId);
    if (target !== army.owner && !atWar(state, army.owner, target))
      return { ok: false, message: `与${sim().getCountry(target).short}并未交战，不能越境。` };
    return { ok: true, message: '可以移动。' };
  }

  function move(state, armyId, regionId) {
    const war = ensure(state);
    const army = war.armies[armyId];
    const check = canMove(state, army, regionId);
    if (!check.ok) return check;
    if (ownerOf(state, regionId) !== army.owner) return { ok: false, message: '进入敌境请使用进攻。' };
    army.region = regionId;
    war.used[army.id] = 'moved';
    return { ok: true, message: `${army.name}移驻${regionOf(state, regionId)?.name || regionId}。` };
  }

  /* ---------- battle ---------- */
  // Only part of a stack can be brought to bear: the rest waits in reserve.
  function engage(units, maxCorps = ATTACK_FRONTAGE_CORPS, maxDivisions = ATTACK_FRONTAGE_DIVISIONS) {
    const picked = [];
    let divisions = 0;
    for (const unit of units) {
      if (picked.length >= maxCorps) break;
      if (divisions >= maxDivisions) break;
      const room = maxDivisions - divisions;
      picked.push({ unit, committed: Math.min(unit.divisions, room) });
      divisions += Math.min(unit.divisions, room);
    }
    return picked;
  }

  // A province is never truly empty: local depots and reservists hold the line.
  function garrisonOf(state, regionId) {
    const owner = ownerOf(state, regionId);
    if (!owner) return 8;
    const pool = Object.values(ensure(state).armies)
      .filter((army) => army.owner === owner)
      .reduce((n, army) => n + army.divisions, 0);
    const total = divisionsFor(state, owner);
    const share = total ? pool / total : 0;
    return round(Math.max(3, 14 * share));
  }

  function techBonusOf(state, code = state.player) {
    return typeof window.ATLAS_TECH?.bonusFor === 'function'
      ? window.ATLAS_TECH.bonusFor(state, code)
      : { attackMul: 0, defenceMul: 0, supplyBonus: 0, recruitDiscount: 0 };
  }

  function power(state, army, terrain, role, committed = army.divisions) {
    const morale = clamp(army.morale / 100, 0.25, 1.2);
    const supply = clamp(army.supply / 100, 0.2, 1);
    const terrainFactor = role === 'defence' ? terrain.value : 1 + (terrain.value - 1) * 0.3;
    const tech = techBonusOf(state, army.owner);
    const techFactor = 1 + (role === 'defence' ? tech.defenceMul : tech.attackMul);
    // Munitions stock only exists for the player's country; allies and enemies
    // have no managed economy and fight at nominal strength.
    const readiness =
      army.owner === state.player && typeof window.ATLAS_ECONOMY?.readiness === 'function'
        ? window.ATLAS_ECONOMY.readiness(state)
        : 1;
    // A named commander only leads the player's own corps.
    const command =
      army.owner === state.player && typeof window.ATLAS_LEADERS?.bonusFor === 'function'
        ? window.ATLAS_LEADERS.bonusFor(state, army.id)
        : { attackMul: 0, defenceMul: 0 };
    const commandFactor = 1 + (role === 'defence' ? command.defenceMul || 0 : command.attackMul || 0);
    const tpl = typeof window.ATLAS_TEMPLATES?.bonusOf === 'function' ? window.ATLAS_TEMPLATES.bonusOf(army) : { attackMul: 0, defenceMul: 0 };
    const tplFactor = 1 + (role === 'defence' ? tpl.defenceMul || 0 : tpl.attackMul || 0);
    return committed * 11 * morale * (0.55 + 0.45 * supply) * terrainFactor * techFactor * readiness * commandFactor * tplFactor;
  }

  function fight(state, armyId, regionId) {
    const war = ensure(state);
    const army = war.armies[armyId];
    if (!army) return { ok: false, message: '找不到这支部队。' };
    if (war.used[army.id]) return { ok: false, message: '该军团本月已经行动。' };
    if (state.player !== army.owner) return { ok: false, message: '你只能指挥本国的部队。' };
    if (!neighbourList(army.region).includes(regionId))
      return { ok: false, message: '只能进攻相邻地区。' };
    const defenderOwner = ownerOf(state, regionId);
    if (defenderOwner === army.owner) return { ok: false, message: '那是己方或盟国地区。' };
    if (!atWar(state, army.owner, defenderOwner))
      return { ok: false, message: `与${sim().getCountry(defenderOwner).short}尚未交战，请先宣战。` };

    // Corps in the same province combine into one attacking stack, but only the
    // frontage can actually engage; the remainder stays in reserve.
    const stack = at(state, army.region).filter(
      (unit) => unit.owner === army.owner && !war.used[unit.id] && unit.divisions > 0
    );
    const column = engage(stack);
    const defenders = engage(
      at(state, regionId).filter((unit) => unit.divisions > 0),
      DEFEND_FRONTAGE_CORPS,
      DEFEND_FRONTAGE_DIVISIONS
    );
    const terrain = terrainOf(regionId);
    let attackPower = 0;
    for (const { unit, committed } of column) attackPower += power(state, unit, terrain, 'attack', committed);
    let defendPower = 0;
    for (const { unit, committed } of defenders) defendPower += power(state, unit, terrain, 'defence', committed);
    if (!defenders.length) defendPower = garrisonOf(state, regionId) * 11 * (0.55 + 0.45) * terrain.value;

    const ratio = attackPower / Math.max(1, defendPower);
    const won = ratio > MIN_WIN_RATIO;
    const totalDivisions = column.reduce((n, entry) => n + entry.committed, 0);
    const lossShare = clamp(ATTACK_LOSS_BASE / Math.max(0.6, ratio), 0.05, 0.4);
    let attackLossTotal = 0;
    for (const { unit, committed } of column) {
      const loss = Math.min(committed, Math.max(1, Math.round(committed * lossShare)));
      unit.divisions = Math.max(0, unit.divisions - loss);
      unit.morale = clamp(tenth(unit.morale - (won ? 6 : 15)), 5, 100);
      unit.supply = clamp(tenth(unit.supply - 20), 0, 100);
      attackLossTotal += loss;
      if (unit.divisions <= 0) delete war.armies[unit.id];
    }
    const defenderLossTotal = [];
    for (const { unit: defender, committed } of defenders) {
      const loss = Math.min(committed, Math.max(1, Math.round(committed * clamp(DEFEND_LOSS_BASE / Math.max(0.6, ratio), 0.05, 0.55))));
      defender.divisions = Math.max(0, defender.divisions - loss);
      defender.morale = clamp(tenth(defender.morale - (won ? 17 : 7)), 5, 100);
      defenderLossTotal.push(loss);
      if (defender.divisions <= 0) delete war.armies[defender.id];
    }

    const losses = { attacker: attackLossTotal, defender: defenderLossTotal.reduce((a, b) => a + b, 0) };
    war.casualties[army.owner] = (war.casualties[army.owner] || 0) + losses.attacker;
    war.casualties[defenderOwner] = (war.casualties[defenderOwner] || 0) + losses.defender;

    let captured = false;
    if (won) {
      captured = true;
      state.owners[regionId] = army.owner;
      for (const defender of at(state, regionId)) {
        if (war.armies[defender.id]) {
          const retreat = neighbourList(regionId).find((id) => ownerOf(state, id) === defenderOwner);
          if (retreat) defender.region = retreat;
        }
      }
      for (const entry of column) {
        const unit = war.armies[entry.unit.id];
        if (unit) unit.region = regionId;
      }
    }

    const battle = {
      date: `${state.year}-${String(state.month).padStart(2, '0')}`,
      attacker: army.owner,
      defender: defenderOwner,
      region: regionId,
      regionName: regionOf(state, regionId)?.name || regionId,
      terrain: terrain.label,
      attackPower: round(attackPower),
      defendPower: round(defendPower),
      ratio: round(ratio),
      won,
      captured,
      losses,
      divisionsCommitted: totalDivisions,
    };
    war.lastBattle = battle;
    // A victory earns the commanding general a level.
    if (won && army.owner === state.player && typeof window.ATLAS_LEADERS?.promote === 'function') {
      const promoted = window.ATLAS_LEADERS.promote(state, army.id);
      if (promoted) battle.promoted = { name: promoted.name, level: promoted.level };
    }
    for (const entry of column) if (war.armies[entry.unit.id]) war.used[entry.unit.id] = 'fought';
    if (!war.armies[army.id]) war.used[army.id] = 'fought';
    return { ok: true, message: `${battle.regionName}${won ? '攻占成功' : '进攻受阻'}，损失 ${attackLossTotal} 个师。`, battle };
  }

  /* ---------- monthly tick ---------- */
  function upkeep(state) {
    const war = ensure(state);
    const total = Object.values(war.armies)
      .filter((army) => army.owner === state.player)
      .reduce((n, army) => {
        const tpl = typeof window.ATLAS_TEMPLATES?.bonusOf === 'function' ? window.ATLAS_TEMPLATES.bonusOf(army) : { upkeepMul: 1 };
        return n + army.divisions * (tpl.upkeepMul || 1);
      }, 0);
    const atWarNow = enemiesOf(state, state.player).length > 0;
    return round(total * MONTHLY_UPKEEP_PER_DIVISION + (atWarNow ? 3 : 0));
  }

  function enemyTurn(state) {
    const war = ensure(state);
    const events = [];
    for (const code of enemiesOf(state, state.player)) {
      for (const army of armiesOf(state, code)) {
        if (war.used[army.id]) continue;
        const candidates = neighbourList(army.region).filter((id) => {
          const owner = ownerOf(state, id);
          return owner === state.player && atWar(state, code, owner);
        });
        if (!candidates.length) {
          // push toward the nearest player province
          const advance = neighbourList(army.region).find((id) => ownerOf(state, id) === code);
          if (advance && Math.random() < 0.5) army.region = advance;
          continue;
        }
        const target = candidates[Math.floor(Math.random() * candidates.length)];
        const defenders = at(state, target);
        const terrain = terrainOf(target);
        const attackPower = power(state, army, terrain, 'attack');
        let defendPower = 0;
        for (const defender of defenders) defendPower += power(state, defender, terrain, 'defence');
        if (!defenders.length)
          defendPower = garrisonOf(state, target) * 11 * (0.55 + 0.45) * terrain.value;
        const ratio = attackPower / Math.max(1, defendPower);
        // The AI will not throw a corps away against a stronger defence.
        if (ratio < MIN_WIN_RATIO) continue;
        const won = true;
        const attackerLoss = Math.max(1, Math.round(army.divisions * clamp(0.32 / Math.max(0.5, ratio), 0.04, 0.45)));
        army.divisions = Math.max(0, army.divisions - attackerLoss);
        army.morale = clamp(tenth(army.morale - (won ? 6 : 14)), 5, 100);
        let defenderLossTotal = 0;
        for (const defender of defenders) {
          const loss = Math.max(1, Math.round(defender.divisions * clamp(0.45 / Math.max(0.6, ratio), 0.05, 0.6)));
          defender.divisions = Math.max(0, defender.divisions - loss);
          defender.morale = clamp(tenth(defender.morale - (won ? 16 : 7)), 5, 100);
          defenderLossTotal += loss;
          if (defender.divisions <= 0) delete war.armies[defender.id];
        }
        war.casualties[code] = (war.casualties[code] || 0) + attackerLoss;
        war.casualties[state.player] = (war.casualties[state.player] || 0) + defenderLossTotal;
        if (won) {
          state.owners[target] = code;
          army.region = target;
          events.push(`${sim().getCountry(code).short}攻占了${regionOf(state, target)?.name || target}`);
        } else {
          events.push(`${sim().getCountry(code).short}对${regionOf(state, target)?.name || target}的进攻被击退`);
        }
        if (army.divisions <= 0) delete war.armies[army.id];
      }
    }
    return events;
  }

  function tick(state) {
    const war = ensure(state);
    for (const army of Object.values(war.armies)) {
      const home = ownerOf(state, army.region) === army.owner;
      // Logistics projects speed up recovery only for the country that built them.
      const recovery = 22 + (home ? techBonusOf(state, army.owner).supplyBonus : 0);
      army.supply = clamp(tenth(army.supply + (home ? recovery : -12)), 0, 100);
      army.morale = clamp(tenth(army.morale + (home && army.supply > 60 ? 4 : 1)), 5, 100);
      if (army.supply <= 0 && army.divisions > 0)
        army.divisions = Math.max(0, army.divisions - 1);
    }
    // Mobilisation: shattered corps are rebuilt from the reserve as long as the
    // country still holds provinces and has not run out of manpower.
    for (const code of [state.player, ...enemiesOf(state, state.player)]) {
      const alive = armiesOf(state, code);
      const held = (geo()?.regions || []).filter((r) => ownerOf(state, r.id) === code).length;
      const target = Math.max(2, Math.round(divisionsFor(state, code) * clamp(held / 4, 0.25, 1)));
      const current = alive.reduce((n, army) => n + army.divisions, 0);
      const pool = war.manpower?.[code] ?? Math.round(divisionsFor(state, code) * 3);
      if (current < target && pool > 0 && held > 0) {
        const need = Math.min(target - current, pool, 4);
        if (need > 0) {
          war.manpower = war.manpower || {};
          war.manpower[code] = pool - need;
          if (!alive.length) {
            // reconstitute a fresh corps at home
            const home = (geo()?.regions || []).find((r) => ownerOf(state, r.id) === code);
            if (home) {
              const id = `${code.toLowerCase()}-r${(war.rebuilt = (war.rebuilt || 0) + 1)}`;
              war.armies[id] = {
                id,
                owner: code,
                name: `${sim().getCountry(code).short}补充军团`,
                region: home.id,
                divisions: need,
                morale: 60,
                supply: 100,
              };
            }
          } else {
            alive.sort((a, b) => a.divisions - b.divisions);
            alive[0].divisions += need;
          }
        }
      }
    }
    war.used = {};
    war.report = null;
    const events = enemyTurn(state);
    if (events.length) war.report = events;
    return events;
  }

  function status(state, code) {
    const war = ensure(state);
    const armies = armiesOf(state, code);
    const divisions = armies.reduce((n, a) => n + a.divisions, 0);
    const provinces = (geo()?.regions || []).filter((r) => ownerOf(state, r.id) === code).length;
    const home = (geo()?.regions || []).filter((r) => ownerOf(state, r.id) === code);
    return {
      armies,
      divisions,
      provinces,
      upkeep: upkeep(state),
      enemies: enemiesOf(state, code),
      casualties: war.casualties[code] || 0,
      manpower: war.manpower?.[code] ?? 0,
      lastBattle: war.lastBattle,
      homeProvinceLost: home.length === 0,
    };
  }

  /* ---------- recruiting ---------- */
  const RECRUIT_COST = 12; // treasury per new corps
  const RECRUIT_DIVISIONS = 6;

  function recruitCost(state) {
    const tech = techBonusOf(state).recruitDiscount || 0;
    const civics = typeof window.ATLAS_CIVICS?.recruitDiscount === 'function' ? window.ATLAS_CIVICS.recruitDiscount(state) : 0;
    const discount = Math.min(0.5, Math.max(0, tech + civics));
    return Math.max(4, Math.round(RECRUIT_COST * (1 - discount)));
  }

  function canRecruit(state, code = state.player, template = 'infantry') {
    const war = ensure(state);
    if (!armiesOf(state, code).length && war.manpower?.[code] <= 0)
      return { ok: false, message: '已经没有可征召的兵员。' };
    const count = armiesOf(state, code).length;
    if (count >= MAX_ARMIES + 2) return { ok: false, message: '军团数量已达上限。' };
    const tpl = window.ATLAS_TEMPLATES;
    const cost = tpl ? tpl.costFor(template, recruitCost(state)) : recruitCost(state);
    if (state.treasury < cost)
      return { ok: false, message: `组建军团需要 ${cost} 国库。` };
    const divisions = tpl ? tpl.divisionsFor(template, RECRUIT_DIVISIONS) : RECRUIT_DIVISIONS;
    const pool = war.manpower?.[code] ?? 0;
    if (pool < divisions) return { ok: false, message: '预备兵员不足。' };
    return { ok: true, message: '可以征召。', cost, divisions, template };
  }

  function recruit(state, regionId, template = 'infantry') {
    const check = canRecruit(state, state.player, template);
    if (!check.ok) return check;
    const war = ensure(state);
    const profile = sim().getCountry(state.player);
    const capitalRegion =
      (profile?.coords && (geo()?.regions || []).find(
        (r) => ownerOf(state, r.id) === state.player && containsPoint(r.id, profile.coords)
      )) || (geo()?.regions || []).find((r) => ownerOf(state, r.id) === state.player);
    const region =
      regionId && ownerOf(state, regionId) === state.player
        ? regionId
        : capitalRegion?.id;
    if (!region) return { ok: false, message: '没有可驻扎的本国地区。' };
    state.treasury = Math.round((state.treasury - check.cost) * 100) / 100;
    war.manpower[state.player] -= check.divisions;
    const id = `${state.player.toLowerCase()}-n${(war.raised = (war.raised || 0) + 1)}`;
    war.armies[id] = {
      id,
      owner: state.player,
      name: `${sim().getCountry(state.player).short}新编军团`,
      region,
      divisions: check.divisions,
      morale: 70,
      supply: 100,
      template: window.ATLAS_TEMPLATES ? template : undefined,
    };
    const tplLabel = window.ATLAS_TEMPLATES ? window.ATLAS_TEMPLATES.of(template).label : '';
    return {
      ok: true,
      message: `新编${tplLabel}已在${regionOf(state, region)?.name || region}组建。`,
      army: war.armies[id],
    };
  }

  function initialise(state) {
    const war = ensure(state);
    war.manpower = {};
    spawn(state, state.player);
    for (const code of Object.keys(war.armies).length ? [...new Set(Object.values(war.armies).map((a) => a.owner))] : [])
      war.manpower[code] = Math.round(divisionsFor(state, code) * 3);
    return state;
  }

  window.ATLAS_WAR = {
    init: initialise,
    ensure,
    spawn,
    status,
    armiesOf,
    at,
    divisionsIn,
    neighbourList,
    terrainOf,
    ownerOf,
    regionOf,
    atWar,
    enemiesOf,
    declare,
    makePeace,
    canMove,
    move,
    fight,
    tick,
    upkeep,
    recruit,
    canRecruit,
    recruitCost,
    frontLine,
    holdLine,
    retrain: (state, armyId, id) => {
      const army = ensure(state).armies[armyId];
      if (!army) return { ok: false, message: '找不到这支部队。' };
      return window.ATLAS_TEMPLATES.retrain(state, army, id);
    },
    RECRUIT_COST,
    MAX_ARMIES,
  };
})();
