/* Named commanders and ministers for Jiyuan 1914.
 * People are game-generated: real-sounding surnames, fictional traits. A general
 * leads one corps and adds a battlefield modifier; a minister holds a portfolio
 * and nudges the economy every month.
 */
(() => {
  'use strict';
  const round = (n) => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  const SURNAMES = {
    FRA: ['杜邦', '勒费弗尔', '莫罗', '吉拉尔', '贝尔捷', '卢梭'],
    DEU: ['施密特', '冯·哈根', '布劳恩', '凯勒', '里希特', '冯·塞克特'],
    GBR: ['史密斯', '怀特', '布朗', '哈里斯', '威尔逊', '克拉克'],
    RUS: ['伊万诺夫', '彼得罗夫', '斯米尔诺夫', '库兹涅佐夫', '索科洛夫', '列别杰夫'],
    OTT: ['凯末尔', '伊斯梅尔', '哈桑', '穆斯塔法', '阿里', '奥斯曼'],
    ITA: ['罗西', '费拉里', '比安基', '罗马诺', '科隆博', '格雷科'],
    USA: ['史密斯', '约翰逊', '布朗', '戴维斯', '米勒', '威尔逊'],
    JPN: ['田中', '铃木', '高桥', '渡边', '伊藤', '山本'],
    CHN: ['王', '李', '张', '刘', '陈', '杨'],
    AUT: ['诺瓦克', '施泰纳', '格鲁伯', '霍夫曼', '鲍尔', '瓦格纳'],
    default: ['马丁', '科斯塔', '诺瓦克', '佩雷斯', '安德森', '范·德·贝尔'],
  };

  const GENERAL_TRAITS = [
    { id: 'assault', label: '猛将', note: '进攻 +10%，防守 −4%', attackMul: 0.1, defenceMul: -0.04 },
    { id: 'steady', label: '稳将', note: '防守 +10%', defenceMul: 0.1 },
    { id: 'logistic', label: '后勤能手', note: '补给恢复 +6', supplyBonus: 6 },
    { id: 'veteran', label: '老成持重', note: '进攻 +3%，防守 +3%', attackMul: 0.03, defenceMul: 0.03 },
  ];

  const POSTS = [
    {
      id: 'finance',
      label: '财政',
      candidates: [
        { id: 'treasurer', name: '理财高手', note: '收入 +5%', incomeMul: 0.05 },
        { id: 'accountant', name: '稳健账房', note: '收入 +2%，民心 +0.1/月', incomeMul: 0.02, supportDrift: 0.1 },
      ],
    },
    {
      id: 'industry',
      label: '工业',
      candidates: [
        { id: 'industrialist', name: '实业家', note: '产业 +0.25/月', industryDrift: 0.25 },
        { id: 'mediator', name: '劳资调解人', note: '民心 +0.15/月，产业 +0.1/月', supportDrift: 0.15, industryDrift: 0.1 },
      ],
    },
    {
      id: 'education',
      label: '教育',
      candidates: [
        { id: 'educator', name: '教育家', note: '发展 +0.3/月', developmentDrift: 0.3 },
        { id: 'disciplinarian', name: '铁腕学监', note: '发展 +0.4/月，民心 −0.1/月', developmentDrift: 0.4, supportDrift: -0.1 },
      ],
    },
  ];

  function hash(text) {
    let h = 2166136261;
    for (const ch of String(text)) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function blank() {
    return { generals: [], ministers: {}, appointments: {}, nextId: 1 };
  }

  function build(state, code) {
    const pool = SURNAMES[code] || SURNAMES.default;
    const seed = hash(code);
    const generals = [];
    for (let i = 0; i < 3; i++) {
      // Walk the surname list with an offset so the three commanders never share a name.
      const surname = pool[(seed + i) % pool.length];
      const trait = GENERAL_TRAITS[(seed + i * 7) % GENERAL_TRAITS.length];
      generals.push({
        id: `${code.toLowerCase()}-g${i + 1}`,
        name: `${surname}将军`,
        trait: trait.id,
        level: 0,
        army: null,
      });
    }
    const ministers = {};
    for (const post of POSTS) ministers[post.id] = post.candidates[(seed + post.id.length) % post.candidates.length].id;
    return { generals, ministers, appointments: {}, nextId: 4 };
  }

  function ensure(state) {
    if (!state.leaders || typeof state.leaders !== 'object' || !Array.isArray(state.leaders.generals)) {
      state.leaders = build(state, state.player || 'FRA');
    }
    const L = state.leaders;
    if (!L.ministers || typeof L.ministers !== 'object') L.ministers = {};
    for (const post of POSTS)
      if (!post.candidates.some((c) => c.id === L.ministers[post.id]))
        L.ministers[post.id] = post.candidates[0].id;
    return L;
  }

  function traitOf(id) {
    return GENERAL_TRAITS.find((t) => t.id === id) || GENERAL_TRAITS[3];
  }

  /** Total battlefield modifier for one army, from its assigned general. */
  function bonusFor(state, armyId) {
    const L = ensure(state);
    const general = L.generals.find((g) => g.army === armyId);
    const total = { attackMul: 0, defenceMul: 0, supplyBonus: 0, name: null, level: 0 };
    if (!general) return total;
    const trait = traitOf(general.trait);
    total.attackMul = round((trait.attackMul || 0) + general.level * 0.03);
    total.defenceMul = round((trait.defenceMul || 0) + general.level * 0.02);
    total.supplyBonus = trait.supplyBonus || 0;
    total.name = general.name;
    total.level = general.level;
    return total;
  }

  function assign(state, generalId, armyId) {
    const L = ensure(state);
    const general = L.generals.find((g) => g.id === generalId);
    if (!general) return { ok: false, message: '没有这位将领。' };
    if (armyId) {
      const holder = L.generals.find((g) => g.army === armyId && g.id !== generalId);
      if (holder) holder.army = null;
    }
    if (!armyId && !general.army) return { ok: false, message: '这位将领尚未带兵。' };
    general.army = armyId || null;
    return { ok: true, message: armyId ? `${general.name}已接掌该军团。` : `${general.name}已卸任。` };
  }

  function appoint(state, postId, candidateId) {
    const L = ensure(state);
    const post = POSTS.find((p) => p.id === postId);
    if (!post) return { ok: false, message: '没有这个部职。' };
    const candidate = post.candidates.find((c) => c.id === candidateId);
    if (!candidate) return { ok: false, message: '没有这位人选。' };
    if (L.ministers[postId] === candidateId) return { ok: false, message: '此人已在此任。' };
    L.ministers[postId] = candidateId;
    return { ok: true, message: `${post.label}改由「${candidate.name}」主持。` };
  }

  /** Monthly ministerial drift, returned as effects for the caller to apply. */
  function monthly(state) {
    const L = ensure(state);
    const out = {};
    for (const post of POSTS) {
      const candidate = post.candidates.find((c) => c.id === L.ministers[post.id]);
      if (!candidate) continue;
      if (candidate.supportDrift) out.support = round((out.support || 0) + candidate.supportDrift);
      if (candidate.industryDrift) out.industry = round((out.industry || 0) + candidate.industryDrift);
      if (candidate.developmentDrift) out.development = round((out.development || 0) + candidate.developmentDrift);
    }
    return out;
  }

  function incomeMul(state) {
    const L = ensure(state);
    let total = 0;
    for (const post of POSTS) {
      const candidate = post.candidates.find((c) => c.id === L.ministers[post.id]);
      if (candidate?.incomeMul) total += candidate.incomeMul;
    }
    // Keep two decimals: a 2% minister would round away at one decimal.
    return Math.round(total * 100) / 100;
  }

  /** A general earns a level when their corps wins a battle. */
  function promote(state, armyId) {
    const L = ensure(state);
    const general = L.generals.find((g) => g.army === armyId);
    if (!general) return null;
    general.level = clamp(general.level + 1, 0, 4);
    return general;
  }

  function status(state, armies = []) {
    const L = ensure(state);
    const byArmy = new Map(armies.map((a) => [a.id, a]));
    return {
      generals: L.generals.map((g) => ({
        ...g,
        traitInfo: traitOf(g.trait),
        armyName: g.army ? byArmy.get(g.army)?.name || g.army : null,
        bonus: bonusFor(state, g.army),
      })),
      posts: POSTS.map((post) => ({
        id: post.id,
        label: post.label,
        current: post.candidates.find((c) => c.id === L.ministers[post.id]),
        candidates: post.candidates,
      })),
      incomeMul: incomeMul(state),
    };
  }

  window.ATLAS_LEADERS = {
    traits: GENERAL_TRAITS,
    posts: POSTS,
    ensure,
    assign,
    appoint,
    bonusFor,
    monthly,
    incomeMul,
    promote,
    status,
  };
})();
