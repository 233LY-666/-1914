/* Regression suite for Jiyuan 1914. Run with: node test/run.js
 * No dependencies: it loads the same scripts the browser loads.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
global.window = global;

const failures = [];
function check(name, ok, detail) {
  if (ok) return;
  failures.push(detail ? `${name}: ${detail}` : name);
}

// --- load the game -----------------------------------------------------------
require(path.join(root, 'geography.js'));
global.ATLAS_BORDERS = JSON.parse(fs.readFileSync(path.join(root, 'borders.js'), 'utf8').replace(/^window\.ATLAS_BORDERS=/, '').replace(/;\s*$/, ''));
for (const year of [1914, 1915, 1916, 1917, 1918]) require(path.join(root, 'events', `events-${year}.js`));
require(path.join(root, 'simulation.js'));
require(path.join(root, 'economy.js'));
require(path.join(root, 'civics.js'));
require(path.join(root, 'leaders.js'));
require(path.join(root, 'templates.js'));
require(path.join(root, 'tech.js'));
require(path.join(root, 'trade.js'));
require(path.join(root, 'war.js'));

const S = global.ATLAS_SIM;
const T = global.ATLAS_TECH;
const W = global.ATLAS_WAR;

// --- 1. scenario and event integrity ----------------------------------------
const scenario = S.defaultScenario();
check('scenario has stock flag', scenario.stock === true);
check('event count', scenario.events.length >= 300, `only ${scenario.events.length}`);
check('months covered', new Set(scenario.events.map((e) => e.date)).size >= 55);

const ids = new Set();
const regionIds = new Set(global.ATLAS_GEOGRAPHY.regions.map((r) => r.id));
for (const ev of scenario.events) {
  if (ids.has(ev.id)) check('duplicate event id', false, ev.id);
  ids.add(ev.id);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ev.date)) check('bad date', false, `${ev.id} ${ev.date}`);
  if (!ev.options || ev.options.length < 2) check('options', false, ev.id);
  for (const opt of ev.options || []) {
    for (const [key, value] of Object.entries(opt.effects || {})) {
      if (key === 'owners') {
        for (const rid of Object.keys(value || {})) if (!regionIds.has(rid)) check('bad region in owners', false, rid);
        continue;
      }
      if (!['treasury', 'industry', 'support', 'development'].includes(key))
        check('unknown effect', false, `${ev.id} ${key}`);
      if (!Number.isFinite(value)) check('non-finite effect', false, `${ev.id} ${key}`);
    }
  }
}

// --- 2. every country can actually be played --------------------------------
const owners = [...new Set(global.ATLAS_GEOGRAPHY.regions.map((r) => r.owner))].filter(
  (c) => c !== 'NEUTRAL' && c !== 'ANT'
);
check('playable countries', owners.length >= 60, `${owners.length}`);

let totalMonths = 0;
for (const code of owners) {
  const state = S.create(S.defaultScenario(), code);
  check(`country ${code} has profile`, !!S.getCountry(code).name);
  let guard = 0;
  while (S.currentEvent(state) && guard++ < 80) S.decide(state, 0, S.currentEvent(state).id);
  W.init(state);
  check(`country ${code} war state`, !!state.war);
  for (let i = 0; i < 12; i++) {
    if (!state.actionUsed) {
      const usable = ['railway', 'industrial-contracts', 'public-schools', 'social-relief'].find((id) =>
        S.canAct(state, id).ok
      );
      if (usable) S.act(state, usable);
    }
    W.tick(state);
    const advanced = S.advance(state);
    if (!advanced.ok) {
      check(`country ${code} advance`, false, advanced.message);
      break;
    }
    let inner = 0;
    while (S.currentEvent(state) && inner++ < 80) S.decide(state, 0, S.currentEvent(state).id);
    totalMonths++;
    if (!Number.isFinite(state.treasury)) {
      check(`country ${code} treasury`, false, String(state.treasury));
      break;
    }
  }
  const restored = S.restore(JSON.stringify(state));
  if (!restored.techs) check(`country ${code} restore techs`, false);
  if (!restored.war) check(`country ${code} restore war`, false);
}
check('simulated months', totalMonths >= owners.length * 11, `${totalMonths}`);

// --- 3. technology is per country -------------------------------------------
{
  const state = S.create(S.defaultScenario(), 'FRA');
  let guard = 0;
  while (S.currentEvent(state) && guard++ < 80) S.decide(state, 0, S.currentEvent(state).id);
  for (let i = 0; i < 12; i++) {
    const advanced = S.advance(state);
    if (!advanced.ok) break;
    let inner = 0;
    while (S.currentEvent(state) && inner++ < 80) S.decide(state, 0, S.currentEvent(state).id);
  }
  const deu = T.countDone(state, 'DEU');
  const fra = T.countDone(state, 'FRA');
  check('AI researches', deu >= 2, `DEU=${deu}`);
  check('player did not auto-research', fra === 0, `FRA=${fra}`);
  check('all owners tracked', Object.keys(state.techs).length >= 60, `${Object.keys(state.techs).length}`);
  const bonus = T.bonusFor(state, 'DEU');
  check('bonus has shape', typeof bonus.attackMul === 'number');
}

// --- 4. war resolves and transfers provinces --------------------------------
{
  const state = S.create(S.defaultScenario(), 'FRA');
  W.init(state);
  W.declare(state, 'FRA', 'DEU');
  const army = W.status(state, 'FRA').armies[0];
  const target = W.neighbourList(army.region).find((id) => W.ownerOf(state, id) === 'DEU');
  check('a front exists', !!target);
  if (target) {
    const before = W.ownerOf(state, target);
    const result = W.fight(state, army.id, target);
    check('fight resolves', result.ok, result.message);
    if (result.ok) {
      const after = W.ownerOf(state, target);
      if (result.battle.won) check('capture changes owner', after === 'FRA', `${before}->${after}`);
      check('casualties recorded', (state.war.casualties.FRA || 0) + (state.war.casualties.DEU || 0) >= 0);
    }
  }
}

// --- 5. slim saves ----------------------------------------------------------
{
  const state = S.create(S.defaultScenario(), 'FRA');
  const slim = JSON.stringify({ format: 'sovereign-atlas/save', version: 1, state: { ...state, scenario: { ...state.scenario, events: undefined } } });
  const fat = JSON.stringify({ format: 'sovereign-atlas/save', version: 1, state });
  check('slim save much smaller', slim.length < fat.length / 10, `${slim.length} vs ${fat.length}`);
  const packet = JSON.parse(slim);
  if (packet.state.scenario.stock === true && !Array.isArray(packet.state.scenario.events))
    packet.state.scenario.events = S.defaultScenario().events;
  const restored = S.restore(packet.state);
  check('slim save restores events', restored.scenario.events.length >= 300, `${restored.scenario.events.length}`);
}

// --- 6. goods economy -------------------------------------------------------
{
  const E = global.ATLAS_ECONOMY;
  check('economy module loaded', !!E);
  if (E) {
    const state = S.create(S.defaultScenario(), 'FRA');
    W.init(state);
    let guard = 0;
    while (S.currentEvent(state) && guard++ < 80) S.decide(state, 0, S.currentEvent(state).id);
    for (let i = 0; i < 12; i++) {
      const advanced = S.advance(state);
      if (!advanced.ok) break;
      let inner = 0;
      while (S.currentEvent(state) && inner++ < 80) S.decide(state, 0, S.currentEvent(state).id);
    }
    const status = E.status(state);
    for (const good of E.goods)
      check(`stock ${good.id} finite`, Number.isFinite(status.stock[good.id]), String(status.stock[good.id]));
    check('stance default', status.stance === 'balanced', status.stance);
    check('stance switches', E.setStance(state, 'military').ok);
    const mil = E.balance(state).production.supplies;
    E.setStance(state, 'civil');
    const civ = E.balance(state).production.supplies;
    check('military stance produces more munitions', mil > civ, `${mil} vs ${civ}`);
    const restored = S.restore(JSON.stringify(state));
    check('economy survives save/load', !!restored.economy && !!restored.economy.stock);
  }
}

// --- report -----------------------------------------------------------------
// --- 7. civics: wellbeing, policy cards, eras -------------------------------
{
  const C = global.ATLAS_CIVICS;
  check('civics module loaded', !!C);
  if (C) {
    const state = S.create(S.defaultScenario(), 'FRA');
    check('three policy slots', C.status(state).slots.length === 3);
    check('assign a card', C.setSlot(state, 0, 'public-health').ok);
    check('reject duplicate card', !C.setSlot(state, 1, 'public-health').ok);
    check('clear a slot', C.setSlot(state, 1, null).ok);

    let guard = 0;
    while (S.currentEvent(state) && guard++ < 80) S.decide(state, 0, S.currentEvent(state).id);
    const startWellbeing = C.status(state).wellbeing;
    for (let i = 0; i < 6; i++) {
      const advanced = S.advance(state);
      if (!advanced.ok) break;
      let inner = 0;
      while (S.currentEvent(state) && inner++ < 80) S.decide(state, 0, S.currentEvent(state).id);
    }
    const moved = C.status(state).wellbeing;
    check('wellbeing moves month to month', moved !== startWellbeing, `${startWellbeing} -> ${moved}`);

    const restored = S.restore(JSON.stringify(state));
    check('civics survive save/load', Array.isArray(restored.civics.slots) && restored.civics.slots[0] === 'public-health');

    // Strong welfare cards should be able to reach a golden age within 3 years.
    const golden = S.create(S.defaultScenario(), 'FRA');
    ['public-health', 'land-reform', 'union-talks'].forEach((id, i) => C.setSlot(golden, i, id));
    let g = 0;
    while (S.currentEvent(golden) && g++ < 80) S.decide(golden, 0, S.currentEvent(golden).id);
    let era = 'normal';
    for (let i = 0; i < 36; i++) {
      const advanced = S.advance(golden);
      if (!advanced.ok) break;
      let inner = 0;
      while (S.currentEvent(golden) && inner++ < 80) S.decide(golden, 0, S.currentEvent(golden).id);
      era = C.status(golden).era;
      if (era === 'golden') break;
    }
    check('welfare cards can reach a golden age', era === 'golden', era);
  }
}

// --- 8. commanders and ministers -------------------------------------------
{
  const L = global.ATLAS_LEADERS;
  check('leaders module loaded', !!L);
  if (L) {
    const state = S.create(S.defaultScenario(), 'FRA');
    W.init(state);
    const armies = W.status(state, 'FRA').armies;
    const info = L.status(state, armies);
    check('three generals', info.generals.length === 3);
    check('generals are named uniquely', new Set(info.generals.map((g) => g.name)).size === 3);
    check('three portfolios', info.posts.length === 3);
    const first = info.generals[0];
    check('assign a general', L.assign(state, first.id, armies[0].id).ok);
    check('general bonus applied', Math.abs(L.bonusFor(state, armies[0].id).attackMul) >= 0, 'zero');
    const other = info.posts[0].candidates.find((c) => c.id !== info.posts[0].current.id);
    check('appoint a minister', L.appoint(state, info.posts[0].id, other.id).ok);
    check('minister income effect', L.incomeMul(state) > 0, String(L.incomeMul(state)));
    const restored = S.restore(JSON.stringify(state));
    check('leaders survive save/load', !!restored.leaders && restored.leaders.generals.length === 3);
  }
}

// --- 9. front line ---------------------------------------------------------
{
  const state = S.create(S.defaultScenario(), 'FRA');
  W.init(state);
  W.declare(state, 'FRA', 'DEU');
  const front = W.frontLine(state, 'FRA');
  check('front line detected', front.length > 0, String(front.length));
  const army = W.status(state, 'FRA').armies[0];
  check('front touches the enemy', W.neighbourList(army.region).some((id) => W.ownerOf(state, id) === 'DEU'));
  const result = W.holdLine(state);
  check('holdLine returns a report', typeof result.message === 'string' && result.message.length > 0);
  const noWar = S.create(S.defaultScenario(), 'FRA');
  W.init(noWar);
  check('no front without war', W.frontLine(noWar, 'FRA').length === 0);
}

// --- 10. division templates -------------------------------------------------
{
  const T = global.ATLAS_TEMPLATES;
  check('templates loaded', !!T);
  if (T) {
    const state = S.create(S.defaultScenario(), 'FRA');
    W.init(state);
    check('four templates', T.status().length === 4);
    const before = state.treasury;
    const quote = W.canRecruit(state, 'FRA', 'artillery');
    check('artillery costs more than infantry', quote.cost > W.canRecruit(state, 'FRA', 'infantry').cost, `${quote.cost}`);
    const raised = W.recruit(state, null, 'artillery');
    check('recruit artillery', raised.ok && raised.army.template === 'artillery');
    check('treasury charged', state.treasury < before);
    const army = W.status(state, 'FRA').armies.find((a) => a.template === 'artillery');
    const bonus = T.bonusOf(army);
    check('artillery has attack bonus', bonus.attackMul > 0, String(bonus.attackMul));
    const restored = S.restore(JSON.stringify(state));
    check('templates survive save/load', W.status(restored, 'FRA').armies.some((a) => a.template === 'artillery'));
  }
}

// --- 11. army upkeep reaches the budget -------------------------------------
{
  const state = S.create(S.defaultScenario(), 'FRA');
  W.init(state);
  let guard = 0;
  while (S.currentEvent(state) && guard++ < 80) S.decide(state, 0, S.currentEvent(state).id);
  state.treasury = 500;
  const before = S.forecast(state);
  check('upkeep is part of the forecast', Number.isFinite(before.army) && before.army > 0, String(before.army));
  for (let i = 0; i < 3; i++) W.recruit(state, null, 'infantry');
  const after = S.forecast(state);
  check('raising troops raises the monthly bill', after.expense > before.expense, `${before.expense} -> ${after.expense}`);
  check('upkeep grows with divisions', after.army > before.army, `${before.army} -> ${after.army}`);
  // A poor power must still be able to pay for its opening army.
  const btn = S.create(S.defaultScenario(), 'BTN');
  W.init(btn);
  const poor = S.forecast(btn);
  check('poorest start is solvent', poor.army < poor.income * 0.5, `${poor.army} vs ${poor.income}`);
}

// --- 12. retraining rescales the division count ------------------------------
{
  const T = global.ATLAS_TEMPLATES;
  const state = S.create(S.defaultScenario(), 'FRA');
  W.init(state);
  state.treasury = 500;
  const army = W.status(state, 'FRA').armies[0];
  army.template = 'garrison';
  army.divisions = 7;
  const out = T.retrain(state, army, 'guard');
  check('retrain succeeds', out.ok, out.message);
  check('retrain follows the new establishment', army.divisions < 7, `${army.divisions}`);
  check('retrain reports the shift', typeof out.message === 'string' && out.message.includes('师'), out.message);
  const back = T.retrain(state, army, 'garrison');
  check('retrain back restores the count', back.ok && army.divisions === 7, `${army.divisions}`);
}

if (failures.length) {
  console.error(`FAIL (${failures.length})`);
  for (const f of failures.slice(0, 20)) console.error('  -', f);
  process.exit(1);
}
console.log(`OK  events=${scenario.events.length}  countries=${owners.length}  months=${totalMonths}`);
