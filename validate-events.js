// Validate every event pack: schema, dates, ids, country codes, effect ranges.
// Run: node validate-events.js
const fs = require('fs');
const path = require('path');

global.window = global;
require('./geography.js');
// borders.json is a build artefact; the repo ships borders.js.
{
  const jsonPath = path.join(__dirname, 'borders.json');
  const jsPath = path.join(__dirname, 'borders.js');
  if (fs.existsSync(jsonPath)) {
    global.ATLAS_BORDERS = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } else if (fs.existsSync(jsPath)) {
    global.ATLAS_BORDERS = JSON.parse(
      fs.readFileSync(jsPath, 'utf8').replace(/^window\.ATLAS_BORDERS\s*=\s*/, '').replace(/;\s*$/, '')
    );
  } else {
    throw new Error('neither borders.json nor borders.js found');
  }
}

const dir = path.join(__dirname, 'events');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^events-\d{4}\.js$/.test(f)) : [];
for (const file of files) require(path.join(dir, file));

require('./simulation.js');
const S = global.ATLAS_SIM;
const scenario = S.defaultScenario();
const events = scenario.events;

const owners = new Set(global.ATLAS_GEOGRAPHY.regions.map((r) => r.owner));
const regionIds = new Set(global.ATLAS_GEOGRAPHY.regions.map((r) => r.id));
// Ranges are enforced for the new packs only; the hand-written core events keep
// their original tuning (some legitimately transfer provinces or push support).
const packIds = new Set();
for (const key of Object.keys(global)) {
  if (!/^ATLAS_EVENTS_\d{4}$/.test(key)) continue;
  for (const row of global[key] || []) if (Array.isArray(row) && row[0]) packIds.add(String(row[0]));
}
const allowed = { treasury: 20, industry: 4, support: 4, development: 4 };
const problems = [];
const ids = new Set();
const byYear = {};
const byMonth = {};
const countriesUsed = new Set();

for (const ev of events) {
  const label = `${ev.id}@${ev.date}`;
  if (ids.has(ev.id)) problems.push(`duplicate id ${ev.id}`);
  ids.add(ev.id);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ev.date)) problems.push(`${label}: bad date`);
  if (!ev.title || ev.title.length > 60) problems.push(`${label}: title length ${ev.title.length}`);
  if (!ev.body || ev.body.length < 20) problems.push(`${label}: body too short`);
  if (ev.body.length > 220) problems.push(`${label}: body too long ${ev.body.length}`);
  if (!Array.isArray(ev.options) || ev.options.length < 2) problems.push(`${label}: needs >=2 options`);
  for (const opt of ev.options) {
    if (!opt.label) problems.push(`${label}: option without label`);
    const strict = packIds.has(ev.id);
    for (const [key, value] of Object.entries(opt.effects || {})) {
      if (key === 'owners') {
        for (const [rid, code] of Object.entries(value || {})) {
          if (!regionIds.has(rid)) problems.push(`${label}: unknown region ${rid}`);
          if (!owners.has(code)) problems.push(`${label}: unknown owner ${code}`);
        }
        continue;
      }
      if (!(key in allowed)) problems.push(`${label}: unknown effect ${key}`);
      else if (typeof value !== 'number' || (strict && Math.abs(value) > allowed[key]))
        problems.push(`${label}: effect ${key}=${value} out of range`);
    }
    if (!Object.keys(opt.effects || {}).length) problems.push(`${label}: option "${opt.label}" has no effects`);
  }
  for (const code of ev.countries || []) {
    countriesUsed.add(code);
    if (!owners.has(code) && !(code in S.countries)) problems.push(`${label}: unknown country ${code}`);
  }
  const year = ev.date.slice(0, 4);
  byYear[year] = (byYear[year] || 0) + 1;
  const month = ev.date;
  byMonth[month] = (byMonth[month] || 0) + 1;
}

const years = Object.keys(byYear).sort();
const months = Object.keys(byMonth).sort();
const emptyMonths = [];
for (let y = 1914; y <= 1919; y++) {
  for (let m = 1; m <= 12; m++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (!byMonth[key]) emptyMonths.push(key);
  }
}
const sparse = months.filter((m) => byMonth[m] < 2);

console.log('files', files.join(', '));
console.log('total events', events.length);
console.log('by year', JSON.stringify(byYear));
console.log('months covered', months.length, 'of 72 (1914-01..1919-12)');
console.log('sparse months (<2)', sparse.length, sparse.slice(0, 12).join(' '));
console.log('countries referenced', countriesUsed.size);
console.log('problems', problems.length);
for (const p of problems.slice(0, 30)) console.log('  -', p);

// Also verify the queue actually pulls events for a player across the war.
let fired = 0;
for (const code of ['FRA', 'DEU', 'GBR', 'RUS', 'OTT', 'AUT']) {
  const state = S.create(S.defaultScenario(), code);
  let guard = 0;
  while (S.currentEvent(state) && guard++ < 500) {
    const ev = S.currentEvent(state);
    if (!S.decide(state, 0, ev.id).ok) break;
    fired++;
  }
  for (let i = 0; i < 60; i++) {
    const adv = S.advance(state);
    if (!adv.ok) break;
    let inner = 0;
    while (S.currentEvent(state) && inner++ < 100) {
      const ev = S.currentEvent(state);
      if (!S.decide(state, 0, ev.id).ok) break;
      fired++;
    }
  }
}
console.log('choices resolved across 6 nations x 5 years', fired);
