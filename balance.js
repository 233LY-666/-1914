// Balance harness: sweep a few combat parameters and report how a 1914
// Franco-German war plays out under each. Run with node.
global.window = global;
require('./geography.js');
global.window.ATLAS_BORDERS = JSON.parse(require('fs').readFileSync(__dirname + '/borders.json', 'utf8'));
require('./simulation.js');

const fs = require('fs');
const path = require('path');
const warSource = fs.readFileSync(path.join(__dirname, 'war.js'), 'utf8');

function loadWar(overrides) {
  let source = warSource;
  for (const [key, value] of Object.entries(overrides)) {
    source = source.replace(new RegExp(`const ${key} = [0-9.]+;`), `const ${key} = ${value};`);
  }
  delete global.ATLAS_WAR;
  // eslint-disable-next-line no-new-func
  new Function(source)();
  return global.ATLAS_WAR;
}

function clearEvents(S, state) {
  let guard = 0;
  while (S.currentEvent(state) && guard++ < 40) S.decide(state, 0, S.currentEvent(state).id);
}

function play(overrides, months = 30) {
  const S = global.ATLAS_SIM;
  const W = loadWar(overrides);
  const state = S.create(S.defaultScenario(), 'FRA');
  W.init(state);
  W.declare(state, 'FRA', 'DEU');
  clearEvents(S, state);
  const startOwners = { ...state.owners };
  let captured = 0;
  let battles = 0;
  let firstCapture = null;
  for (let i = 0; i < months; i++) {
    const status = W.status(state, 'FRA');
    const candidates = status.armies
      .filter((army) => army.divisions > 0)
      .map((army) => ({
        army,
        target: W.neighbourList(army.region).find((id) => W.ownerOf(state, id) === 'DEU'),
      }))
      .filter((entry) => entry.target);
    if (candidates.length) {
      const { army, target } = candidates[0];
      const before = W.ownerOf(state, target);
      const result = W.fight(state, army.id, target);
      if (result.ok) {
        battles++;
        if (result.battle.captured && before !== 'FRA') {
          captured++;
          if (!firstCapture) firstCapture = i + 1;
        }
      }
    }
    W.tick(state);
    const advanced = S.advance(state);
    if (!advanced.ok) break;
    clearEvents(S, state);
    if (W.status(state, 'FRA').divisions <= 0) break;
  }
  const status = W.status(state, 'FRA');
  const heldByFra = Object.entries(state.owners).filter(([, owner]) => owner === 'FRA').length;
  return {
    captured,
    battles,
    firstCapture,
    fraDivisions: status.divisions,
    deuDivisions: W.status(state, 'DEU').divisions,
    casualties: { FRA: state.war.casualties.FRA || 0, DEU: state.war.casualties.DEU || 0 },
    provincesHeld: heldByFra,
    changed: Object.keys(state.owners).filter((id) => state.owners[id] !== startOwners[id]).length,
  };
}

const configs = [
  { name: '当前', overrides: {} },
  { name: '阈值1.25', overrides: { MIN_WIN_RATIO: 1.25 } },
  { name: '阈值1.35', overrides: { MIN_WIN_RATIO: 1.35 } },
  { name: '守方纵深', overrides: { DEFEND_FRONTAGE_DIVISIONS: 12, DEFEND_FRONTAGE_CORPS: 3 } },
  { name: '守方纵深+1.25', overrides: { DEFEND_FRONTAGE_DIVISIONS: 12, DEFEND_FRONTAGE_CORPS: 3, MIN_WIN_RATIO: 1.25 } },
  { name: '攻方伤重', overrides: { ATTACK_LOSS_BASE: 0.45, MIN_WIN_RATIO: 1.2 } },
];

for (const config of configs) {
  try {
    const result = play(config.overrides);
    console.log(config.name.padEnd(14), JSON.stringify(result));
  } catch (error) {
    console.log(config.name.padEnd(14), 'ERROR', error.message);
  }
}
