(() => {
  'use strict';
  const S = window.ATLAS_SIM,
    G = window.ATLAS_GEOGRAPHY,
    A = window.ATLAS_ASSETS || { paris: 'atlas-paris.jpg', milan: 'atlas-milan.jpg' };
  const $ = (id) => document.getElementById(id);
  const escape = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const safeUrl = (value) => (/^https?:\/\//i.test(String(value)) ? escape(value) : '');
  const link = (url, label) =>
    safeUrl(url)
      ? `<a class="text-link" href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`
      : escape(label);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
  const pad = (n) => String(n).padStart(2, '0');
  const monthOf = (game) => `${game.year}-${pad(game.month)}`;
  const plainDate = (iso) => {
    const match = String(iso).match(/^(\d{4})-(\d{2})/);
    return match ? `${match[1]} 年 ${+match[2]} 月` : String(iso || '');
  };
  const names = { treasury: '国库', industry: '产业', support: '民心', development: '发展' };
  const neutral = new Set(['ANT', 'ATA', 'NEUTRAL', 'UNCLAIMED', 'NONE', 'INT']);
  const regionById = new Map(G.regions.map((r) => [r.id, r]));
  const available = [...new Set(G.regions.map((r) => r.owner))].filter(
    (code) => !neutral.has(code)
  );
  const allCountries = [...new Set([...available, ...Object.keys(S.countries)])].filter(
    (code) => !neutral.has(code)
  );
  const shownCountry = (code) => {
    const c = S.getCountry(code);
    const fallback = G.regions.find((r) => r.owner === code);
    if (c.name === code && fallback) return { ...c, name: fallback.name, short: fallback.name };
    return c;
  };
  const sortedCountries = allCountries.sort((a, b) =>
    (shownCountry(a).short || a).localeCompare(shownCountry(b).short || b, 'zh-CN')
  );
  const scenarioKinds = Object.keys(names);
  const storagePrefix = 'jiyuan.sovereign-atlas.v1.';
  const loadLocal = (key) => {
    try {
      const s = localStorage.getItem(storagePrefix + key);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  };
  const saveLocal = (key, data) => {
    try {
      localStorage.setItem(storagePrefix + key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  };
  function toast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.textContent = message;
    $('toast-container').append(node);
    setTimeout(() => {
      node.classList.add('exit');
      setTimeout(() => node.remove(), 240);
    }, 3300);
  }
  function makeSave() {
    // The stock scenario's 321 dispatches live in code, not in the save file.
    // Rebuilding them on load keeps a save at a few KB instead of ~180 KB.
    const trimmed =
      state.scenario?.stock === true
        ? { ...state, scenario: { ...state.scenario, events: undefined } }
        : state;
    return { format: 'sovereign-atlas/save', version: 1, savedAt: new Date().toISOString(), state: trimmed };
  }
  function autoSave() {
    hasCampaign = true;
    const yes = saveLocal('autosave', makeSave());
    if (!yes && !storageNotice) {
      storageNotice = true;
      toast('浏览器未能保留进度。可在「载入」中导出存档。', 'error');
    }
    return yes;
  }
  function restored(packet) {
    if (
      packet?.format !== 'sovereign-atlas/save' ||
      packet.version !== 1 ||
      !packet.state?.scenario ||
      !regionCountry(packet.state.player) ||
      !Number.isInteger(packet.state.year) ||
      packet.state.month < 1 ||
      packet.state.month > 12
    )
      throw Error('文件中没有可读取的纪元存档。');
    // Slim saves carry no dispatch list; restore it from the bundled scenario.
    if (packet.state.scenario.stock === true && !Array.isArray(packet.state.scenario.events))
      packet.state.scenario.events = S.defaultScenario().events;
    validateScenario(packet.state.scenario);
    const game = S.restore(packet.state);
    if (!game || !game.scenario || !Array.isArray(game.queue)) throw Error('存档数据不完整。');
    return game;
  }
  function regionCountry(code) {
    return (
      typeof code === 'string' &&
      (available.includes(code) || allCountries.includes(S.getCountry(code).id))
    );
  }
  let state = S.create(S.defaultScenario(), 'FRA'),
    storageNotice = false,
    hasCampaign = false;
  try {
    const last = loadLocal('autosave');
    if (last) {
      state = restored(last);
      hasCampaign = true;
    }
  } catch {
    setTimeout(() => toast('上次自动存档无法读取，已打开初始剧本。', 'error'), 50);
  }
  if (window.ATLAS_WAR) window.ATLAS_WAR.init(state);
  let selected = state.player,
    selectedRegion = null,
    modalView = null,
    editor = null,
    pickForEditor = false,
    returnFocus = null,
    lastQuarter = null,
    civicsSlot = null,
    importType = null;
  const map = new window.ATLAS_MAP.WorldMap(
    $('world-map'),
    G,
    () => state,
    (region, code) => {
      if (pickForEditor && editor) {
        pickForEditor = false;
        editor.region = region.id;
        editor.tab = 'owners';
        showEditor();
        return;
      }
      selected = code;
      selectedRegion = region.id;
      map.setSelection(code, region.id);
      renderPanel();
      if (window.innerWidth < 761) $('country-panel').scrollTop = 0;
    }
  );
  const posture = { FRA: '巴黎 · 埃菲尔铁塔与世博会喷泉，1900', ITA: '米兰 · 大教堂广场，约 1900' };
  const portraits = new Map();
  function ownerOf(region) {
    return state.owners[region.id] || region.owner;
  }
  function uniqueOwners() {
    return [...new Set(G.regions.map(ownerOf))].filter((c) => !neutral.has(c));
  }
  function countryOptions(value, includeEmpty = false) {
    return (
      (includeEmpty ? '<option value="">全球</option>' : '') +
      sortedCountries
        .map(
          (id) =>
            `<option value="${escape(id)}" ${id === value ? 'selected' : ''}>${escape(shownCountry(id).short)} · ${escape(id)}</option>`
        )
        .join('')
    );
  }
  function hintEffects(effects = {}) {
    const parts = Object.entries(names).flatMap(([k, label]) => {
      const v = Number(effects[k] || 0);
      return v ? [`${label} ${v > 0 ? '+' : '−'}${Math.abs(v)}`] : [];
    });
    for (const [region, code] of Object.entries(effects.owners || {})) {
      parts.push(`${regionById.get(region)?.name || region} → ${shownCountry(code).short}`);
    }
    return parts.join('　') || '维持现状';
  }
  function escapeSource(source) {
    return source?.title ? link(source.url, source.title) : '自定义剧本';
  }
  function nav(active = 'map') {
    for (const id of ['map', 'government', 'history', 'editor'])
      $('nav-' + id).classList.toggle('active', id === active);
  }
  function modal(title, kicker, body, view = 'other') {
    if ($('modal-backdrop').classList.contains('hidden')) returnFocus = document.activeElement;
    modalView = view;
    $('modal').innerHTML =
      `<button class="modal-x" data-cmd="close" aria-label="关闭窗口">×</button><div class="modal-eyebrow">${escape(kicker)}</div><h2 id="modal-title" class="modal-title">${escape(title)}</h2>${body}`;
    $('modal-backdrop').classList.remove('hidden');
    document.body.classList.add('modal-open');
    $('modal').scrollTop = 0;
    $('modal').focus({ preventScroll: true });
    nav(
      view === 'government'
        ? 'government'
        : view === 'event' || view === 'history'
          ? 'history'
          : editor && !$('editor-panel').classList.contains('hidden')
            ? 'editor'
            : 'map'
    );
  }
  function closeModal() {
    modalView = null;
    $('modal-backdrop').classList.add('hidden');
    document.body.classList.remove('modal-open');
    nav(editor && !$('editor-panel').classList.contains('hidden') ? 'editor' : 'map');
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  function situationPhoto(code) {
    if (code === 'FRA') return A.paris;
    if (code === 'ITA') return A.milan;
    const key = code + JSON.stringify(state.owners);
    if (!portraits.has(key)) {
      if (portraits.size > 20) portraits.clear();
      portraits.set(key, map.postcard(code));
    }
    return portraits.get(key);
  }
  function renderTurnControls() {
    const country = shownCountry(state.player);
    const event = S.currentEvent(state);
    const policy = S.actions.find((action) => action.id === state.actionUsed);
    const techNode = window.ATLAS_TECH?.nodeOf(state.actionUsed);
    const policyName =
      policy?.label || techNode?.label || (state.actionUsed?.startsWith('trade-') ? '对外商约' : '本月国策');
    const summary = state.actionUsed
      ? `本月已执行${policyName}`
      : '可选一项国策，也可保留本月预算';
    $('player-country').textContent = country.short;
    $('player-home').setAttribute('aria-label', `你执政的国家是${country.name}，回到我的国家`);
    $('advance-button').querySelector('div > span').textContent = event
      ? `处理事件 · ${state.queue.length}`
      : '推进一个月';
    $('advance-button').classList.toggle('event-pending', !!event);
    $('next-date').textContent = event
      ? '完成本月决议后推进时间'
      : `结算至 ${state.month === 12 ? `${state.year + 1}.01` : `${state.year}.${pad(state.month + 1)}`}`;
    $('date-label').nextElementSibling.innerHTML = `<i></i>${event ? '等待你的决议' : '等待你结束回合'}`;
    $('focus-player').textContent = `⌖ 我的国家 · ${country.short}`;
    const controls = $('turn-controls');
    controls.className = `turn-controls${event ? ' has-event' : ''}`;
    controls.innerHTML = `<div class="turn-control-copy"><strong>${event ? '本月待办' : '本月安排'}</strong><span>${escape(event?.title || summary)}</span></div><div class="turn-control-buttons"><button class="button compact" data-cmd="government">${state.actionUsed ? '查看本月国策' : '施行国策'}</button>${event ? `<button class="button compact primary" data-cmd="event" data-event-id="${escape(event.id)}">处理事件 →</button>` : '<button class="button compact primary" data-cmd="advance">结束本月 →</button>'}</div>`;
    if (selected !== state.player) {
      const notice = document.createElement('div');
      notice.className = 'viewing-country';
      notice.innerHTML = `<span>正在查看${escape(shownCountry(selected).short)}<br>你执政的是${escape(country.short)}</span><button data-cmd="return-player">返回${escape(country.short)}</button>`;
      controls.append(notice);
    }
  }
  function showCountryPicker() {
    const first = hasCampaign ? state.player : 'FRA';
    const choices = [...new Set([first, 'CHN', 'FRA', 'DEU', 'GBR', 'RUS', 'USA', 'JPN', 'BRA'])]
      .filter((code) => available.includes(code));
    const cards = choices.map((code) => {
      const country = shownCountry(code);
      return `<button class="country-choice${code === first ? ' selected' : ''}" data-cmd="pick-start-country" data-id="${escape(code)}" aria-pressed="${code === first}"><i class="country-swatch" style="background:${window.ATLAS_MAP.politicalColour(code)}"></i><strong>${escape(country.short)}</strong><small>${escape(country.capital)}</small></button>`;
    }).join('');
    modal(
      '选择你要执政的国家',
      '1914 · 风暴前的世界',
      `<p class="country-description">每回合一个月。施行国策、处理历史事件，再结算国库和国家发展。</p><div class="country-choices">${cards}</div><label class="editor-label" for="start-country">全部国家<select class="editor-select" id="start-country">${countryOptions(first)}</select></label><div class="country-start-summary" id="country-start-summary"></div><div class="modal-footer"><button class="modal-button" data-cmd="close">${hasCampaign ? '返回当前对局' : '先看看地图'}</button><button class="modal-button primary" id="start-country-button" data-cmd="start-country">开始执政</button></div>`,
      'country-picker'
    );
    updateCountryPicker(first);
  }
  function updateCountryPicker(code) {
    const country = shownCountry(code);
    $('start-country').value = code;
    for (const card of document.querySelectorAll('.country-choice')) {
      const active = card.dataset.id === code;
      card.classList.toggle('selected', active);
      card.setAttribute('aria-pressed', String(active));
    }
    $('country-start-summary').innerHTML = `<strong>你将执政${escape(country.name)}</strong><span>首都 ${escape(country.capital)} · ${escape(country.government)}</span><p>${escape(country.economy)}</p>`;
    $('start-country-button').textContent = `开始执政${country.short} →`;
  }
  function warSection() {
    const war = window.ATLAS_WAR;
    if (!war) return '';
    const status = war.status(state, state.player);
    const enemies = status.enemies;
    const corps = status.armies
      .slice()
      .sort((a, b) => b.divisions - a.divisions)
      .map((army) => {
        const region = regionById.get(army.region);
        const targets = war
          .neighbourList(army.region)
          .filter((id) => {
            const owner = war.ownerOf(state, id);
            return owner !== state.player && war.atWar(state, state.player, owner);
          })
          .slice(0, 3);
        const targetButtons = targets
          .map(
            (id) =>
              `<button class="corps-target" data-cmd="attack" data-army="${escape(army.id)}" data-region="${escape(id)}">进攻 ${escape(regionById.get(id)?.name || id)}</button>`
          )
          .join('');
        const template = window.ATLAS_TEMPLATES
          ? window.ATLAS_TEMPLATES.of(army.template)
          : { label: '步兵师', note: '' };
        const retrainOptions = window.ATLAS_TEMPLATES
          ? window.ATLAS_TEMPLATES.status()
              .filter((tpl) => tpl.id !== army.template)
              .map(
                (tpl) =>
                  `<button class="retrain-opt" data-cmd="retrain" data-army="${escape(army.id)}" data-tpl="${escape(tpl.id)}" title="${escape(tpl.note)}">改${escape(tpl.label)}</button>`
              )
              .join('')
          : '';
        const retrain = retrainOptions
          ? `<details class="retrain-box"><summary title="花国库换编制，兵力按新编制重算">整编 ▾</summary><div class="retrain-list">${retrainOptions}</div></details>`
          : '';
        return `<div class="corps-row"><div class="corps-head"><span class="corps-name">${escape(army.name)}</span><span class="corps-stat">${army.divisions} 师 · 士气 ${Math.round(army.morale)}</span></div><div class="corps-meta">驻 ${escape(region?.name || army.region)} · 补给 ${Math.round(army.supply)}% · <span class="corps-tpl" title="${escape(template.note)}">${escape(template.label)}</span>${retrain}</div>${targetButtons ? `<div class="corps-targets">${targetButtons}</div>` : enemies.length ? '' : '<div class="corps-hint">与邻国交战后方可进攻</div>'}</div>`;
      })
      .join('');
    const recruit = war.canRecruit(state);
    const belligerents = uniqueOwners()
      .filter((code) => code !== state.player)
      .slice(0, 40)
      .map(
        (code) =>
          `<button class="war-declare" data-cmd="declare" data-id="${escape(code)}" title="向${escape(shownCountry(code).short)}宣战">${escape(shownCountry(code).short)}</button>`
      )
      .join('');
    const tech = window.ATLAS_TECH;
    const enemyTech = tech
      ? enemies
          .map((code) => {
            const b = tech.bonusFor(state, code);
            const n = tech.countDone(state, code);
            const bits = [
              b.attackMul ? `进攻+${Math.round(b.attackMul * 100)}%` : '',
              b.defenceMul ? `防守+${Math.round(b.defenceMul * 100)}%` : '',
            ].filter(Boolean);
            return `${escape(shownCountry(code).short)} ${n}/12${bits.length ? `（${bits.join('、')}）` : ''}`;
          })
          .join('　')
      : '';
    const front = enemies.length ? war.frontLine(state, state.player) : [];
    const frontHeld = front.filter((id) => status.armies.some((army) => army.region === id)).length;
    const frontLine =
      enemies.length && front.length
        ? `<div class="front-row"><span>战线 <b>${frontHeld}</b> / ${front.length} 省有驻军</span><button class="front-fill" data-cmd="hold-line" title="把多余军团调到无人驻守的前线省份">自动填线</button></div>`
        : '';
    return `<div class="panel-section war-section"><div class="section-heading"><span>陆军</span><small>${status.divisions} 师 · ${status.provinces} 个地区</small></div><div class="war-status"><span>交战：${enemies.length ? enemies.map((code) => escape(shownCountry(code).short)).join('、') : '无'}</span><span>伤亡：${fmt(status.casualties)} 师</span><span>兵员：${fmt(status.manpower)}</span></div>${frontLine}${enemyTech ? `<div class="war-tech">对手技术：${enemyTech}</div>` : ''}<div class="corps-list">${corps || '<div class="corps-hint">尚无军团。征召一支开始作战。</div>'}</div><div class="war-actions"><details class="recruit-box"><summary class="button compact" title="选择兵种后征召">征召军团 ▾</summary><div class="recruit-list">${(window.ATLAS_TEMPLATES ? window.ATLAS_TEMPLATES.status() : []).map((tpl) => { const quote = war.canRecruit(state, state.player, tpl.id); return `<button class="recruit-opt" data-cmd="recruit-tpl" data-tpl="${escape(tpl.id)}" ${quote.ok ? '' : 'disabled'} title="${escape(quote.ok ? tpl.note : quote.message)}"><strong>${escape(tpl.label)}</strong><small>${escape(tpl.note)}</small><em>${quote.divisions} 师 · ${quote.cost} 国库</em></button>`; }).join('')}</div></details><details class="war-declare-box"><summary>宣战…</summary><div class="war-declare-list">${belligerents}</div></details></div>${status.lastBattle ? `<div class="battle-card ${status.lastBattle.won ? 'won' : 'lost'}"><div class="battle-title">${escape(status.lastBattle.regionName)} · ${status.lastBattle.won ? '攻占' : '受阻'}</div><div class="battle-nums">战力 ${fmt(status.lastBattle.attackPower)} 对 ${fmt(status.lastBattle.defendPower)}　比值 ${status.lastBattle.ratio}　地形 ${escape(status.lastBattle.terrain)}</div><div class="battle-loss">损失 ${status.lastBattle.losses.attacker} 个师 · 敌方 ${status.lastBattle.losses.defender}</div></div>` : ''}</div>`;
  }
  function renderPanel() {
    const host = $('country-panel'),
      c = shownCountry(selected),
      player = selected === state.player;
    const oldScroll = host.scrollTop,
      region = regionById.get(selectedRegion);
    const local = player ? state : { ...c.initial, treasury: state.scenario.treasury },
      photo = situationPhoto(selected);
    const owned = G.regions.filter((r) => ownerOf(r) === selected).length,
      ev = S.currentEvent(state);
    const pictureCaption = posture[selected] || `${c.capital || c.short}周边 · 地图局部`;
    const hero = `<div class="archive-hero">${photo ? `<img src="${photo}" alt="${escape(pictureCaption)}">` : ''}<span class="hero-tag"><i></i>${photo && posture[selected] ? '历史影像' : '区域地图'}</span><span class="hero-credit">${escape(pictureCaption)}</span></div>`;
    const identity = `<div class="panel-mast"><span class="panel-eyebrow"><i class="country-swatch" style="background:${window.ATLAS_MAP.politicalColour(selected)}"></i> 国家档案 <b>/</b> ${escape(selected)}</span><button class="panel-locate" data-cmd="locate" title="在地图上定位" aria-label="定位所选国家">⌖</button></div><div class="country-title-row"><h2 class="country-title">${escape(c.name)}</h2><span class="player-badge"><i></i>${player ? '执政中' : neutral.has(selected) ? '地理区' : '观察中'}</span></div><div class="country-short">${escape(c.government || '地理区域')}${c.capital ? `<i>／</i> 首都 ${escape(c.capital)}` : ''}</div>${region ? `<div class="region-line">选中地区 <strong>${escape(region.name)}</strong></div>` : ''}`;
    const ledger = `<div class="section-heading"><span>国家指标</span><small>${player ? '本月账面' : '开局估值'}</small></div><div class="ledger"><div><small><i class="ledger-mark gold"></i>国库</small><b>${fmt(local.treasury ?? state.scenario.treasury)}</b></div><div><small><i class="ledger-mark sage"></i>产业</small><b>${fmt(local.industry)}</b></div><div><small><i class="ledger-mark rust"></i>民心</small><b>${fmt(local.support)}<em>%</em></b></div></div>`;
    let content = '';
    if (player) {
      const goals = S.goals(state),
        goal = goals.find((g) => !g.done) || goals[goals.length - 1];
      const forecast = S.forecast(state);
      const mandate = goal
        ? `<button class="objective-card goal-card" data-cmd="government"><div class="objective-title">${escape(goal.label)}</div><div class="objective-progress"><i style="width:${clamp((goal.value / Math.max(1, goal.target)) * 100, 0, 100)}%"></i></div><div class="objective-meta"><span>当前 / 目标</span><span>${fmt(goal.value)} / ${fmt(goal.target)}</span></div></button>`
        : '';
      content = `<div class="panel-section ledger-section">${ledger}<button class="ledger-link" data-cmd="government">${forecast.net >= 0 ? '预计本月结余' : '预计本月收支'} ${forecast.net >= 0 ? '+' : ''}${fmt(forecast.net)} <span>内阁与国策 →</span></button></div><div class="panel-section"><div class="section-heading"><span>内阁公文</span><small>${state.queue.length ? `${state.queue.length} 件待议` : '本月已阅'}</small></div><button class="dispatch" data-cmd="${ev ? 'event' : 'history'}"${ev ? ` data-event-id="${escape(ev.id)}"` : ''}><span class="dispatch-icon">✉</span><span class="dispatch-main"><small>${ev ? '待你裁决' : '执政纪事'}</small><strong>${escape(ev?.title || '查阅本月纪事')}</strong></span><span class="dispatch-chevron">›</span></button></div>${warSection()}${goal ? `<div class="panel-section"><div class="section-heading"><span>任期目标</span><small>${goals.filter((g) => g.done).length} / ${goals.length} 已达成</small></div>${mandate}</div>` : ''}`;
    } else if (!neutral.has(selected)) {
      content = `<div class="panel-section ledger-section">${ledger}</div><div class="panel-section"><div class="section-heading"><span>国家概况</span><small>${owned} 个地图地区</small></div><p class="country-description">${escape(c.economy || '该国家可从历史剧本中选择执政，运用预算发展产业并应对国际事件。')}</p></div><button class="button govern-this" data-cmd="trade">${window.ATLAS_TRADE.offer(state, selected).existing ? '查看商约' : '洽谈商约'} <span>→</span></button><button class="quiet-button" data-cmd="switch-player">以${escape(c.short)}开局</button><span class="quiet-divider"> / </span><button class="quiet-button" data-cmd="return-player">返回执政国</button>`;
    } else {
      content = `<p class="country-description">此处作为地理区域记录。你可以在地图上选择其他国家查看档案。</p><button class="quiet-button" data-cmd="return-player">返回执政国</button>`;
    }
    host.innerHTML = `<section class="turn-controls" id="turn-controls" aria-label="本月可执行的操作"></section><div class="country-overview"><div class="dossier-identity">${identity}</div>${hero}</div><div class="panel-inner">${content}</div>`;
    renderTurnControls();
    host.scrollTop = oldScroll;
  }
  function renderLegend() {
    const node = $('map-legend');
    let list = [];
    if (map.mode === 'political') {
      list = [
        ['GBR', '英国'],
        ['FRA', '法国'],
        ['DEU', '德国'],
        ['RUS', '俄国'],
        ['CHN', '中国'],
        ['USA', '美国'],
      ].map(([code, name]) => [window.ATLAS_MAP.politicalColour(code), name]);
    } else if (map.mode === 'economy') {
      list = [
        [20, '产业 < 40'],
        [45, '40–58'],
        [60, '59–77'],
        [80, '78 以上'],
      ].map(([v, name]) => [window.ATLAS_MAP.economyColour(v), name]);
    } else
      list = [
        ['#a7ac8c', '高低起伏'],
        ['#c1d3c8', '湖泊'],
        ['#84a5a0', '河流'],
        ['#d9dfc9', '平原'],
      ];
    node.innerHTML = list
      .map(
        ([colour, label]) =>
          `<span class="legend-item"><i class="legend-chip" style="background:${colour}"></i>${escape(label)}</span>`
      )
      .join('');
  }
  function renderTime() {
    const next =
      state.month === 12 ? `${state.year + 1}.01` : `${state.year}.${pad(state.month + 1)}`;
    $('year-label').textContent = state.year;
    $('heading-year').textContent = state.year;
    $('date-label').textContent = `${state.month} 月 1 日`;
    $('next-date').textContent = `下一回合 · ${next}`;
    $('season-label').textContent = state.scenario.name;
    $('event-dot').classList.toggle('show', state.queue.length > 0);
    $('month-track').innerHTML = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1,
        has = state.scenario.events.some(
          (e) =>
            e.date === `${state.year}-${pad(m)}` &&
            (!e.countries?.length || e.countries.includes(state.player))
        );
      return `<div class="month-chip ${m < state.month ? 'past' : ''} ${m === state.month ? 'current' : ''} ${has ? 'event' : ''}" title="${m} 月${has ? ' · 有编年事件' : ''}"><span class="month-name">${`${m}`.padStart(2, '0')}</span></div>`;
    }).join('');
    $('map-caption-text').textContent =
      `${state.year} 年 · ${{ political: '政治版图', terrain: '地形晕渲', economy: '产业分布' }[map.mode]}`;
    $('map-region-count').textContent = `${G.regions.length} 个地区`;
  }
  function render() {
    map.player = state.player;
    map.setSelection(selected, selectedRegion);
    renderTime();
    renderLegend();
    renderPanel();
  }
  function takeAction(id) {
    const out = S.act(state, id);
    if (out.ok) {
      autoSave();
      render();
    }
    toast(out.message, out.ok ? 'success' : 'error');
    if (modalView === 'government') showGovernment();
  }
  function showTrade() {
    const t = window.ATLAS_TRADE,
      quote = t.offer(state, selected),
      c = shownCountry(selected),
      remaining = quote.existing ? quote.existing.starts + t.term - state.turn : t.term;
    modal(
      `与${c.short}的商约`,
      '对外贸易  /  COMMERCIAL TREATY',
      `<div class="government-ledger trade-ledger"><div><small>${quote.existing ? '剩余期限' : '有效期'}</small><b>${remaining} 月</b></div><div><small>设立费用</small><b>${quote.existing ? '已付' : fmt(quote.cost)}</b></div><div><small>每月入账</small><b>+${fmt(quote.existing?.monthly || quote.income)}</b></div></div><p class="country-description">拨款设立商贸办事处后，贸易收入从本月底开始结算，到期后可以续签。签约占用本月的一次国策名额，同时最多维持三项商约。</p>${quote.reason ? `<div class="helper-box">${escape(quote.reason)}</div>` : ''}<div class="modal-footer"><button class="modal-button" data-cmd="close">返回地图</button>${quote.ok ? `<button class="modal-button primary" data-cmd="sign-trade">签署商约 · 支付 ${fmt(quote.cost)}</button>` : ''}</div>`,
      'other'
    );
  }
  function leadersHtml() {
    const L = window.ATLAS_LEADERS;
    const war = window.ATLAS_WAR;
    if (!L || !war) return '';
    const status = L.status(state, war.status(state, state.player).armies);
    const armies = war.status(state, state.player).armies;
    const generalRows = status.generals
      .map((g) => {
        const options = ['<option value="">待命</option>']
          .concat(
            armies.map(
              (army) =>
                `<option value="${escape(army.id)}" ${g.army === army.id ? 'selected' : ''}>${escape(army.name)}</option>`
            )
          )
          .join('');
        return `<div class="leader-row"><span class="leader-main"><strong>${escape(g.name)}</strong><small>${escape(g.traitInfo.label)} · ${escape(g.traitInfo.note)} · Lv ${g.level}</small></span><select class="general-select" data-general="${escape(g.id)}" aria-label="为${escape(g.name)}指定军团">${options}</select></div>`;
      })
      .join('');
    const postRows = status.posts
      .map((post) => {
        const buttons = post.candidates
          .map(
            (cand) =>
              `<button class="post-cand${cand.id === post.current.id ? ' active' : ''}" data-cmd="appoint" data-post="${escape(post.id)}" data-cand="${escape(cand.id)}" title="${escape(cand.note)}">${escape(cand.name)}</button>`
          )
          .join('');
        return `<div class="leader-row"><span class="leader-main"><strong>${escape(post.label)}</strong><small>${escape(post.current.note)}</small></span><div class="post-cands">${buttons}</div></div>`;
      })
      .join('');
    return `<div class="dialog-heading"><h3>将帅与内阁</h3><span>${status.generals.filter((g) => g.army).length} 位将领已带兵</span></div><div class="leaders-box"><div class="leader-group"><div class="leader-head">将领<small>胜仗可晋升，每级 +3% 进攻</small></div>${generalRows}</div><div class="leader-group"><div class="leader-head">内阁<small>官员每月带来持续影响</small></div>${postRows}</div></div>`;
  }
  function civicsHtml() {
    const civ = window.ATLAS_CIVICS;
    if (!civ) return '';
    const status = civ.status(state);
    const eraText = { golden: '黄金时代', unrest: '社会动荡', normal: '常态' }[status.era];
    const slots = status.slots
      .map((slot) => {
        const name = slot.card ? slot.card.label : '空位';
        return `<div class="civic-slot${slot.card ? '' : ' empty'}"><span class="civic-index">${slot.index + 1}</span><span class="civic-name">${escape(name)}${slot.card ? `<small>${escape(slot.card.note)}</small>` : ''}</span><button class="civic-change" data-cmd="slot" data-index="${slot.index}">${slot.card ? '更换' : '指派'}</button></div>`;
      })
      .join('');
    const picker =
      civicsSlot === null
        ? ''
        : `<div class="civic-catalogue"><div class="catalogue-head">为第 ${civicsSlot + 1} 位指派政令<button class="civic-close" data-cmd="slot-close">收起</button></div>${status.catalogue
            .map((card) => {
              const used = status.slots.some((s) => s.card && s.card.id === card.id && s.index !== civicsSlot);
              const bits = Object.entries(card.effects || {})
                .map(([k, v]) => `${names[k] || k} ${v > 0 ? '+' : '−'}${Math.abs(v)}`)
                .join('　');
              return `<button class="civic-card${used ? ' used' : ''}" data-cmd="pick-card" data-index="${civicsSlot}" data-card="${escape(card.id)}" ${used ? 'disabled' : ''}><strong>${escape(card.label)}</strong><small>${escape(card.note)}</small><em>${escape(bits)}　民生 ${card.wellbeing > 0 ? '+' : ''}${card.wellbeing}</em></button>`;
            })
            .join('')}<button class="civic-card clear" data-cmd="pick-card" data-index="${civicsSlot}" data-card="">撤下此位</button></div>`;
    return `<div class="dialog-heading"><h3>民生与施政</h3><span>${escape(status.tier)} · ${escape(eraText)}</span></div><div class="civics-box"><div class="wellbeing-row"><span>民生指数</span><b>${Math.round(status.wellbeing)}</b><div class="wellbeing-bar"><i style="width:${Math.round(status.wellbeing)}%"></i></div></div><div class="civic-slots">${slots}</div>${picker}<div class="econ-note">民生 ≥72 持续半年进入黄金时代（收入 +8%）；≤32 持续半年陷入社会动荡（收入 −8%）。政令每月结算一次，可随时更换。</div></div>`;
  }
  function economyHtml() {
    const eco = window.ATLAS_ECONOMY;
    if (!eco) return '';
    const status = eco.status(state);
    const rows = eco.goods
      .map((good) => {
        const short = status.shortages.includes(good.id);
        const net = status.net[good.id];
        return `<div class="good-row${short ? ' short' : ''}"><span class="good-name">${escape(good.label)}<small>${escape(good.note)}</small></span><span class="good-stock">${fmt(status.stock[good.id])}</span><span class="good-flow">${net >= 0 ? '+' : ''}${fmt(net)}</span></div>`;
      })
      .join('');
    const stances = status.stances
      .map(
        (stance) =>
          `<button class="stance-chip${stance.id === status.stance ? ' active' : ''}" data-cmd="stance" data-id="${escape(stance.id)}" title="${escape(stance.note)}">${escape(stance.label)}</button>`
      )
      .join('');
    const warn = status.shortages.length
      ? `<div class="econ-warn">短缺：${status.shortages.map((id) => escape(eco.goods.find((g) => g.id === id)?.label || id)).join('、')}　民心与工业正在承压</div>`
      : '';
    return `<div class="dialog-heading"><h3>国民经济</h3><span>战备 ${Math.round(status.readiness * 100)}%</span></div><div class="economy-box"><div class="good-list">${rows}</div><div class="stance-row">${stances}</div>${warn}<div class="econ-note">库存上限 ${status.cap}；低于 ${status.low} 记为短缺。军需不足会削弱部队战力。</div></div>`;
  }
  function techTreeHtml() {
    const tech = window.ATLAS_TECH;
    if (!tech) return '';
    const bonus = tech.bonus(state);
    const done = tech.countDone(state);
    const branches = tech
      .status(state)
      .map(
        (branch) => `<div class="tech-branch"><div class="tech-branch-head"><b>${escape(branch.label)}</b><small>${escape(branch.note)}</small></div><div class="tech-nodes">${branch.nodes
          .map((node, index) => {
            const can = S.canAct(state, node.id);
            const usable = can.ok;
            const label = node.state === 'done' ? '已完成' : usable ? '推进 →' : node.reason;
            return `<button class="tech-node tech-${node.state}" data-cmd="act" data-id="${escape(node.id)}" ${usable ? '' : 'disabled'} title="${escape(node.reason)}"><span class="tech-tier">${index + 1}</span><strong>${escape(node.label)}</strong><small>${node.year} · ${node.cost} 国库</small><em>${escape(hintEffects(node.effects))}</em><span class="tech-go">${escape(label)}</span></button>`;
          })
          .join('')}</div></div>`
      )
      .join('');
    const parts = [
      bonus.incomeMul ? `收入 +${Math.round(bonus.incomeMul * 100)}%` : '',
      bonus.attackMul ? `进攻 +${Math.round(bonus.attackMul * 100)}%` : '',
      bonus.defenceMul ? `防守 +${Math.round(bonus.defenceMul * 100)}%` : '',
      bonus.supplyBonus ? `补给恢复 +${bonus.supplyBonus}` : '',
      bonus.recruitDiscount ? `征召 −${Math.round(bonus.recruitDiscount * 100)}%` : '',
      bonus.supportDrift ? `民心 +${bonus.supportDrift}/月` : '',
      bonus.developmentDrift ? `发展 +${bonus.developmentDrift}/月` : '',
    ].filter(Boolean);
    return `<div class="dialog-heading"><h3>技术与国策</h3><span>${done} / ${tech.total} 已推进</span></div><div class="tech-tree">${branches}</div>${parts.length ? `<div class="tech-bonus">已生效：${parts.map((p) => escape(p)).join('　')}</div>` : ''}`;
  }
  function showGovernment() {
    const f = S.forecast(state),
      goals = S.goals(state),
      country = shownCountry(state.player);
    const extras = S.actions
      .filter((act) => !window.ATLAS_TECH?.isTech(act.id))
      .map((act, i) => {
        const can = S.canAct(state, act.id);
        return `<button class="project-row" data-cmd="act" data-id="${escape(act.id)}" ${can.ok ? '' : 'disabled'} title="${escape(can.ok ? act.description : can.message)}"><span class="project-icon">${['▦', '◇'][i % 2]}</span><span><strong>${escape(act.label)}</strong><small>${escape(act.description)}</small><em>${escape(hintEffects(act.effects))}</em></span><span class="project-choose">${state.actionUsed === act.id ? '已执行' : can.ok ? '施行 →' : '—'}</span></button>`;
      })
      .join('');
    const nextStep = S.currentEvent(state)
      ? `<button class="modal-button primary" data-cmd="event" data-event-id="${escape(S.currentEvent(state).id)}">处理本月事件 →</button>`
      : '<button class="modal-button primary" data-cmd="advance">结束本月 →</button>';
    modal(
      '内阁与国策',
      `${country.short} · ${plainDate(monthOf(state))}`,
      `<div class="government-ledger"><div><small>国库</small><b>${fmt(state.treasury)}</b></div><div><small>本月收入</small><b>+${fmt(f.income)}</b></div><div><small>本月支出</small><b>−${fmt(f.expense)}</b></div><div><small>发展</small><b>${fmt(state.development)}</b></div></div>${civicsHtml()}${economyHtml()}${leadersHtml()}${techTreeHtml()}<div class="dialog-heading"><h3>临时措施</h3><span>${state.actionUsed ? '本月已施行一项' : '不占科技树，同占本月名额'}</span></div><div class="project-list">${extras}</div>${
        window.ATLAS_TRADE.active(state).length
          ? `<div class="dialog-heading"><h3>生效商约</h3><span>每月 +${fmt(window.ATLAS_TRADE.income(state))}</span></div><div class="treaty-summary">${window.ATLAS_TRADE.active(
              state
            )
              .map(
                ([code, t]) =>
                  `${escape(shownCountry(code).short)} · 余 ${t.starts + 6 - state.turn} 个月`
              )
              .join('　／　')}</div>`
          : ''
      }${state.arrears || state.debt ? `<div class="helper-box">待偿欠款 ${fmt(state.arrears || state.debt)}，月度结余优先用于偿还。</div>` : ''}<div class="dialog-heading"><h3>任期目标</h3><span>${goals.filter((g) => g.done).length} / ${goals.length}</span></div>${goalRows(goals)}${state.assessments.length ? `<div class="helper-box">上次季评 · ${escape(state.assessments.at(-1).summary)}</div>` : ''}<div class="modal-footer"><button class="modal-button" data-cmd="close">返回地图</button>${nextStep}</div>`,
      'government'
    );
  }
  function goalRows(goals) {
    return `<div class="goal-list">${goals.map((g) => `<div class="goal-row ${g.done ? 'done' : ''}"><span class="goal-mark">${g.done ? '✓' : '·'}</span><span class="goal-copy">${escape(g.label)}</span><span class="goal-meter">${fmt(g.value)} / ${fmt(g.target)}</span></div>`).join('')}</div>`;
  }
  function showEvent(eventId) {
    const ev = (eventId && S.eventById(state, eventId)) || S.currentEvent(state);
    if (!ev) {
      showHistory('log');
      return;
    }
    const body = `<div class="modal-meta"><span>${escape(ev.date)}</span> ${ev.countries?.length ? '国家事件' : '国际事件'} · 本月待议 ${state.queue.length} 件</div><div class="dialog-heading"><h3>历史背景</h3></div><div class="modal-body"><p>${escape(ev.body)}</p></div><div class="modal-source"><span>史料</span>${escapeSource(ev.source)}</div><div class="dialog-heading"><h3>内阁决议</h3><span>选项与数值为游戏推演</span></div><div class="modal-options">${ev.options.map((o, i) => `<button class="event-option" data-cmd="decide" data-index="${i}" data-event-id="${escape(ev.id)}"><span class="option-text"><span class="option-title">${escape(o.label)}</span><span class="option-effects">${escape(hintEffects(o.effects))}</span></span><span class="option-arrow">→</span></button>`).join('')}</div>`;
    modal(ev.title, '历史事件  /  CABINET DISPATCH', body, 'event');
  }
  function decide(index, eventId) {
    const result = S.decide(state, index, eventId);
    if (!result.ok) {
      toast(result.message, 'error');
      return;
    }
    autoSave();
    render();
    toast(result.message);
    if (S.currentEvent(state)) {
      showEvent();
      return;
    }
    closeModal();
    if (lastQuarter) showQuarter();
  }
  function advance() {
    if (pickForEditor || !$('editor-panel').classList.contains('hidden')) {
      toast('收起编辑器后即可继续当前对局。');
      return;
    }
    if (S.currentEvent(state)) {
      showEvent();
      return;
    }
    closeModal();
    const oldCount = state.assessments.length,
      out = S.advance(state);
    if (!out.ok) {
      toast(out.message, 'error');
      return;
    }
    // Resolve the enemy's month after the player has finished their own orders.
    const warReport = window.ATLAS_WAR ? window.ATLAS_WAR.tick(state) : [];
    if (state.assessments.length > oldCount) lastQuarter = state.assessments.at(-1);
    autoSave();
    render();
    if (warReport.length) toast(warReport.join('；'), 'error');
    if (S.currentEvent(state)) showEvent();
    else if (lastQuarter) showQuarter();
    else toast(`${plainDate(monthOf(state))}，新一月的预算已到账。`);
  }
  function showQuarter() {
    const q = lastQuarter;
    if (!q) return;
    lastQuarter = null;
    modal(
      '季度国情评估',
      `${q.date}  /  QUARTERLY REVIEW`,
      `<div class="assessment-score"><div><div class="score-label">综合评分</div><div class="score-number">${fmt(q.score)}</div></div><div class="assessment-grade">${escape(q.grade)}</div></div><p class="country-description">${escape(q.summary)}</p>${goalRows(q.goals || S.goals(state))}<div class="modal-footer"><button class="modal-button primary" data-cmd="close">返回地图</button></div>`,
      'history'
    );
  }
  function showHistory(tab = 'log') {
    const cur = S.currentEvent(state),
      tabs = `<div class="dialog-tabs"><button data-cmd="history-log" class="${tab === 'log' ? 'selected' : ''}">执政纪事</button><button data-cmd="history-archive" class="${tab === 'archive' ? 'selected' : ''}">剧本编年</button></div>`;
    let entries = '';
    if (tab === 'log') {
      entries =
        state.log
          .slice()
          .reverse()
          .map(
            (row) =>
              `<div class="chronicle-entry"><time>${escape(row.date)}</time><div><strong>${escape(row.title)}</strong><p>${escape(row.text)}</p></div></div>`
          )
          .join('') || '<p class="country-description">开局后的国策、事件和季评将记入此册。</p>';
    } else {
      entries =
        state.scenario.events
          .filter((e) => !e.countries?.length || e.countries.includes(state.player))
          .slice()
          .sort((a, b) => a.date.localeCompare(b.date))
          .map(
            (ev) =>
              `<details class="archive-entry"><summary><time>${escape(ev.date)}</time><span>${escape(ev.title)}</span><small>${state.resolved.includes(ev.id) ? '已处理' : '史事'}</small></summary><p>${escape(ev.body)}</p><div class="source-note">史料 ${escapeSource(ev.source)}</div></details>`
          )
          .join('') || '<p class="country-description">此剧本还没有编入适用于该国的历史事件。</p>';
    }
    modal(
      '历史纪事',
      `${shownCountry(state.player).short} · ${plainDate(monthOf(state))}`,
      `${cur ? `<button class="pending-inline" data-cmd="event" data-event-id="${escape(cur.id)}"><span>待议公文</span><strong>${escape(cur.title)}</strong><b>处理 →</b></button>` : ''}${tabs}<div class="chronicle">${entries}</div>`,
      'history'
    );
  }
  function showHelp() {
    modal(
      '在世界地图上执政',
      '玩法手册  /  FIELD GUIDE',
      `<div class="help-list"><div><b>选择国家</b><p>点击地图或搜索国名。初始执政法国，其他国家档案中有「以该国开局」按钮。</p></div><div><b>指挥陆军</b><p>右侧「陆军」列出你的军团。先向邻国宣战，军团所在省旁边出现可进攻的目标，点一下就打。打赢占领该地区，地图颜色随之改变；打输要付出血的代价。</p></div><div><b>兵棋规则</b><p>每个军团每月只能行动一次。一次进攻最多投入 15 个师，防守方阵线只能容纳 10 个师，所以集中兵力才能突破。山地、丘陵会削弱进攻方。补给耗尽会掉兵，士气低下的部队会崩。</p></div><div><b>征召与编制</b><p>「征召军团」展开四种师编制：步兵师最便宜、炮兵师进攻强、近卫师攻守均衡但最贵、守备师防守强且最省。编制决定带走几个师、花多少国库、每月维持多少——军费每月从国库扣，养兵是有成本的。已组建的军团可以花国库整编，兵力会按新编制重算。打光的部队会从兵员池自动补充，兵员耗尽就只能停战。</p></div><div><b>战线</b><p>与邻国交战后，面板会显示「战线 X / Y 省有驻军」。点「自动填线」，多余军团会沿己方领土逐月调往无人驻守的前线省份；海外前线没有陆路可通，会单独提示。</p></div><div><b>技术与国策</b><p>「国政」里是一棵 4 条分支、12 个节点的科技树：铁路运输、工业产能、教育与技术、民生动员。每月只能推进一项，后面的节点要先完成前面的，并到指定年份才解锁。完成后永久生效，比如铁路线提高补给恢复、工业线提高收入和降低征召成本。每个国家各研究各的，对手也在推进。</p></div><div><b>施政与民生</b><p>「国政」有 3 个政令位，从 10 张政令卡里挑，每张一得一失。下方民生指数（0–100）≥72 持续半年进入黄金时代（收入 +8%），≤32 持续半年陷入社会动荡（收入 −8%）。指数会向 50 回归，想长期待在黄金时代得持续投入。</p></div><div><b>将帅与内阁</b><p>3 位将领各有特质，指派到军团后才生效；打赢一场仗晋升一级，最多 4 级。3 个部职（财政/工业/教育）各两位人选，每月持续影响收入、产业、民心或发展。</p></div><div><b>三类物资</b><p>每月生产并消耗粮食、钢铁、军需。库存低于 8 记为短缺：缺粮掉民心、缺钢掉工业、缺军需直接削弱部队战力。三种生产方针随时切换，打仗前最好切到军工优先。</p></div><div><b>度过一个月</b><p>在「国政」中推进一项技术或临时措施，处理内阁公文，然后点「结束本月」。敌方会在月末反攻。</p></div><div><b>编写剧本</b><p>「编辑」可以改起始年月、资金、地区归属与事件。保存后「以此开局」。</p></div></div><div class="shortcut-list"><span><kbd>/</kbd>查找国家</span><span><kbd>F</kbd>重置地图</span><span><kbd>＋ / −</kbd>缩放</span><span><kbd>Esc</kbd>关闭面板</span></div>`
    );
  }
  function showSources() {
    const sources = G.sources || [];
    modal(
      '史料与制作说明',
      '资料目录  /  ATLAS SOURCES',
      `<div class="modal-body"><p>《纪元 · 1914》从 1914 年 1 月的国家与属地出发。政治边界适合全球至国家尺度。国库、产业、发展与民心是游戏指标。其他国家以开局资料展示。</p><p>${escape(G.note || '部分殖民地按宗主国归并，地名按开局时期展示。')}</p></div><div class="source-grid">${sources.map((s) => `<div class="source-row"><div class="source-name">${link(s.url, s.title)}</div><div class="source-note">${escape(s.license || '')}${s.note ? ' · ' + escape(s.note) : ''}</div></div>`).join('')}<div class="source-row"><div class="source-name">${link('https://www.loc.gov/resource/cph.3g10687/', '巴黎世博会历史影像 · 美国国会图书馆')}</div><div class="source-note">巴黎，1900 年，馆藏编号 cph.3g10687。米兰大教堂广场影像（${link('https://www.loc.gov/resource/cph.3g10688/', 'cph.3g10688')}）。照片经裁切和色调处理。</div></div><div class="source-row"><div class="source-name">事件与地名</div><div class="source-note">「纪事 → 剧本编年」内的事件可逐条展开，查看历史背景及出处。剧本选项与任期目标由游戏模拟。</div></div></div><div class="modal-footer"><button class="modal-button primary" data-cmd="close">返回地图</button></div>`
    );
  }
  function exportJson(data, name) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function saveManual() {
    hasCampaign = true;
    if (saveLocal('manual', makeSave()))
      toast(`已保存 ${shownCountry(state.player).short} · ${plainDate(monthOf(state))}`);
    else {
      exportJson(makeSave(), `纪元-存档-${state.player}-${monthOf(state)}.json`);
      toast('已导出存档文件。');
    }
  }
  function showSaves() {
    const packets = [
      ['manual', '手动存档'],
      ['autosave', '最近进度'],
      ['previous', '上一次对局'],
    ];
    const entries = packets
      .map(([key, title]) => {
        const p = loadLocal(key);
        if (!p?.state)
          return `<div class="save-row empty"><div><b>${title}</b><small>暂无记录</small></div></div>`;
        const game = p.state;
        return `<div class="save-row"><div><b>${title} · ${escape(shownCountry(game.player).short)}</b><small>${escape(plainDate(monthOf(game)))}　${escape(game.scenario?.name || '')}</small></div><button class="modal-button" data-cmd="load-slot" data-id="${key}">读取</button></div>`;
      })
      .join('');
    modal(
      '存档与开局',
      '档案柜  /  CAMPAIGNS',
      `<div class="save-list">${entries}</div><div class="dialog-heading"><h3>携带存档</h3></div><div class="edit-actions"><button data-cmd="export-save">导出当前存档</button><button data-cmd="import-save">从文件导入</button></div><div class="modal-footer"><button class="modal-button" data-cmd="new-default">重开历史剧本</button><button class="modal-button primary" data-cmd="close">返回地图</button></div>`,
      'saves'
    );
  }
  function enterGame(game, home = true) {
    if (hasCampaign) saveLocal('previous', makeSave());
    state = game;
    hasCampaign = true;
    if (window.ATLAS_WAR) window.ATLAS_WAR.init(state);
    selected = state.player;
    selectedRegion = null;
    lastQuarter = null;
    portraits.clear();
    hideEditor();
    editor = null;
    closeModal();
    autoSave();
    if (home) map.startWorld();
    render();
    $('country-panel').scrollTop = 0;
  }
  let pendingStart = null;
  function confirmStart(scenario, code) {
    pendingStart = { scenario: JSON.parse(JSON.stringify(scenario)), code };
    modal(
      `以${shownCountry(code).short}开局`,
      '新任期  /  NEW CAMPAIGN',
      `<p class="country-description">将从 ${escape(plainDate(scenario.start))} 开始「${escape(scenario.name)}」。当前对局会存入「上一次对局」。手动存档可以随时载入。</p><div class="modal-footer"><button class="modal-button" data-cmd="close">暂不开始</button><button class="modal-button primary" data-cmd="confirm-start">开始执政</button></div>`
    );
  }
  function showImport(type) {
    importType = type;
    const input = $('import-input');
    input.value = '';
    input.click();
  }
  function validateScenario(d) {
    if (
      !d ||
      typeof d !== 'object' ||
      !d.name?.trim?.() ||
      d.name.length > 100 ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(d.start) ||
      Number(d.start.slice(0, 4)) < 1000 ||
      Number(d.start.slice(0, 4)) > 9900 ||
      !Number.isFinite(d.treasury) ||
      d.treasury < 0 ||
      d.treasury > 100000 ||
      !Array.isArray(d.events) ||
      d.events.length > 600
    )
      throw Error('请检查剧本名称、开局年月、资金和事件数量。');
    const checkOwners = (owners) => {
      if (!owners || typeof owners !== 'object' || Array.isArray(owners))
        throw Error('领地归属的数据格式有误。');
      for (const [id, code] of Object.entries(owners))
        if (!regionById.has(id) || !regionCountry(code))
          throw Error('领地归属含有无法识别的地区或国家。');
    };
    checkOwners(d.owners || {});
    const ids = new Set();
    for (const ev of d.events) {
      if (
        !ev ||
        typeof ev.id !== 'string' ||
        !ev.id ||
        ev.id.length > 120 ||
        ids.has(ev.id) ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(ev.date) ||
        !ev.title?.trim?.() ||
        ev.title.length > 180 ||
        typeof ev.body !== 'string' ||
        !ev.body.trim() ||
        ev.body.length > 6500 ||
        !Array.isArray(ev.options) ||
        ev.options.length < 2 ||
        ev.options.length > 10
      )
        throw Error('每个事件需要唯一编号、年月、标题、正文和至少两个选项。');
      ids.add(ev.id);
      if (ev.countries && !Array.isArray(ev.countries)) throw Error('国家筛选格式有误。');
      if (ev.countries?.some((c) => !regionCountry(c)))
        throw Error(`事件「${ev.title}」中的国家代码无效。`);
      for (const opt of ev.options) {
        if (!opt || !opt.label?.trim?.() || opt.label.length > 210)
          throw Error(`请填写「${ev.title}」的选项名称。`);
        const fx = opt.effects || {};
        for (const k of scenarioKinds)
          if (k in fx && (!Number.isFinite(fx[k]) || Math.abs(fx[k]) > 10000))
            throw Error('事件的数值效果需在 −10,000 与 10,000 之间。');
        if (fx.owners) checkOwners(fx.owners);
      }
    }
    return d;
  }
  function eventId() {
    return (
      'custom-' +
      (globalThis.crypto?.randomUUID?.() ||
        Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7))
    );
  }
  function newEvent(date) {
    return {
      id: eventId(),
      date,
      title: '新事件',
      body: '写下这次事件的历史背景。',
      countries: [],
      source: { title: '自定义剧本', url: '' },
      options: [
        { label: '予以支持', effects: { treasury: -5, development: 2 } },
        { label: '保持观望', effects: { support: 1 } },
      ],
    };
  }
  function hideEditor() {
    pickForEditor = false;
    $('editor-panel').classList.add('hidden');
    $('map-guide').classList.remove('picking');
    $('map-guide').innerHTML = '拖动平移<span>·</span>滚轮缩放<span>·</span>点击国家';
    nav('map');
  }
  function openEditor() {
    if (!$('editor-panel').classList.contains('hidden')) {
      hideEditor();
      return;
    }
    if (!editor) {
      let draft = state.scenario;
      const saved = loadLocal('scenario');
      if (saved?.scenario)
        try {
          draft = validateScenario(saved.scenario);
        } catch {}
      editor = {
        draft: JSON.parse(JSON.stringify(draft)),
        tab: 'basic',
        region:
          selectedRegion || G.regions.find((r) => r.owner === selected)?.id || G.regions[0].id,
        event: null,
        playAs: state.player,
      };
    }
    showEditor();
  }
  function editorBase() {
    const d = editor.draft;
    return `<label class="editor-label" for="sc-name">剧本名称</label><input class="editor-input" id="sc-name" data-field="name" maxlength="100" value="${escape(d.name)}"><div class="editor-row"><label class="editor-label">开局年月<input class="editor-input" type="month" data-field="start" value="${escape(d.start)}"></label><label class="editor-label">起始国库<input class="editor-input" type="number" min="0" max="100000" data-field="treasury" value="${escape(d.treasury)}"></label></div><label class="editor-label">开局执政国<select class="editor-select" data-field="playAs">${countryOptions(editor.playAs)}</select></label><div class="helper-box">剧本设置在新对局里生效。可以先存到浏览器，或导出一份文件。</div><div class="edit-actions"><button data-ed="export">导出剧本</button><button data-ed="import">导入剧本</button><button data-ed="from-current">复制当前对局剧本</button></div>`;
  }
  function regionOptions(selectedId) {
    return [...G.regions]
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
      .map(
        (r) =>
          `<option value="${escape(r.id)}" ${r.id === selectedId ? 'selected' : ''}>${escape(r.name)}</option>`
      )
      .join('');
  }
  function editorOwners() {
    const d = editor.draft,
      r = regionById.get(editor.region) || G.regions[0],
      newOwner = d.owners[r.id] || r.owner;
    const changed = Object.entries(d.owners)
      .map(
        ([id, code]) =>
          `<button class="editor-list-item" data-ed="pick-region" data-id="${escape(id)}"><span class="editor-list-name">${escape(regionById.get(id)?.name || id)}</span><span class="editor-list-meta">${escape(shownCountry(code).short)} ›</span></button>`
      )
      .join('');
    return `<div class="edit-actions"><button data-ed="map-pick">⌖ 在地图上点选地区</button></div><label class="editor-label">选择地区<select class="editor-select" data-field="region">${regionOptions(r.id)}</select></label><label class="editor-label">开局归属<select class="editor-select" data-field="owner">${neutral.has(newOwner) ? `<option selected value="${escape(newOwner)}">地理区域</option>` : ''}${countryOptions(newOwner)}</select></label>${d.owners[r.id] ? '<div class="edit-actions"><button data-ed="reset-owner">恢复该地区历史归属</button></div>' : ''}<div class="helper-box">历史底图归属　${escape(shownCountry(r.owner).short)}<br>剧本开局归属　${escape(shownCountry(newOwner).short)}</div><div class="dialog-heading"><h3>已改写地区</h3><span>${Object.keys(d.owners).length}</span></div><div class="editor-list">${changed || '<span class="source-note">当前使用历史开局归属。</span>'}</div>`;
  }
  function effectFields(opt, i) {
    const fx = opt.effects || {};
    const transfer = Object.entries(fx.owners || {})[0];
    return `<div class="editor-option"><label class="editor-label">决议 ${i + 1}<input class="editor-input" data-opt="${i}" data-of="label" maxlength="210" value="${escape(opt.label)}"></label><div class="effect-grid">${scenarioKinds.map((k) => `<label>${names[k]}<input type="number" class="editor-input-small" min="-10000" max="10000" data-opt="${i}" data-fx="${k}" value="${escape(fx[k] || 0)}"></label>`).join('')}</div><details class="transfer"><summary>改变领地归属${transfer ? ' · 已设置' : ''}</summary><label class="editor-label">移交地区<select class="editor-select" data-opt="${i}" data-transfer="region"><option value="">无移交</option>${regionOptions(transfer?.[0])}</select></label><label class="editor-label">接收国<select class="editor-select" data-opt="${i}" data-transfer="owner">${countryOptions(transfer?.[1] || editor.playAs)}</select></label></details></div>`;
  }
  function editorEvents() {
    const d = editor.draft,
      ev = d.events.find((e) => e.id === editor.event);
    if (!ev)
      return `<button class="editor-button primary" data-ed="add-event">＋ 新建事件</button><div class="editor-list-count">${d.events.length} 个事件 · 点击修改</div><div class="editor-list">${d.events
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(
          (e) =>
            `<button class="editor-list-item" data-ed="open-event" data-id="${escape(e.id)}"><span class="editor-list-meta">${escape(e.date)}</span><span class="editor-list-name">${escape(e.title)}</span><span>›</span></button>`
        )
        .join('')}</div>`;
    return `<div class="edit-actions"><button data-ed="event-back">← 返回事件列表</button></div><label class="editor-label">事件标题<input class="editor-input" data-event="title" maxlength="180" value="${escape(ev.title)}"></label><div class="editor-row"><label class="editor-label">触发年月<input class="editor-input" type="month" data-event="date" value="${escape(ev.date)}"></label><label class="editor-label">适用国家代码<input class="editor-input" data-event="countries" placeholder="全球留空，多个用逗号" value="${escape((ev.countries || []).join(', '))}"></label></div><label class="editor-label">历史背景<textarea class="editor-textarea" data-event="body" maxlength="6500">${escape(ev.body)}</textarea></label><details class="transfer"><summary>史料出处</summary><label class="editor-label">资料名称<input class="editor-input" data-event="source-title" value="${escape(ev.source?.title || '')}"></label><label class="editor-label">链接<input class="editor-input" type="url" data-event="source-url" value="${escape(ev.source?.url || '')}"></label></details><div class="dialog-heading"><h3>决议效果</h3><span>正数增加，负数减少</span></div>${ev.options.map(effectFields).join('')}<div class="edit-actions">${ev.options.length < 10 ? '<button data-ed="add-option">＋ 增加决议选项</button>' : ''}${ev.options.length > 2 ? '<button data-ed="remove-option">移除末项决议</button>' : ''}<button data-ed="remove-event">删除此事件</button></div>`;
  }
  function showEditor(keepScroll = false) {
    pickForEditor = false;
    const host = $('editor-panel'),
      scroll = keepScroll ? host.scrollTop : 0;
    host.classList.remove('hidden');
    $('map-guide').classList.remove('picking');
    $('map-guide').innerHTML = '拖动平移<span>·</span>滚轮缩放<span>·</span>点击国家';
    nav('editor');
    const tab = editor.tab;
    host.innerHTML = `<div class="editor-head"><div><div class="editor-kicker">SCENARIO WORKSHOP</div><div class="editor-heading">剧本编辑器</div></div><button class="editor-close" data-ed="close" aria-label="收起编辑器">×</button></div><div class="editor-tabs">${[
      ['basic', '剧本'],
      ['owners', '领地'],
      ['events', '事件'],
    ]
      .map(
        ([id, label]) =>
          `<button class="${tab === id ? 'selected' : ''}" data-ed="tab" data-id="${id}">${label}</button>`
      )
      .join(
        ''
      )}</div><div class="editor-content">${tab === 'basic' ? editorBase() : tab === 'owners' ? editorOwners() : editorEvents()}</div><div class="editor-toolbar"><button class="editor-button" data-ed="save">保存剧本</button><button class="editor-button primary" data-ed="apply">以此开局 →</button></div>`;
    host.scrollTop = scroll;
  }
  function savedDraft() {
    validateScenario(editor.draft);
    return { format: 'sovereign-atlas/scenario', version: 1, scenario: editor.draft };
  }
  $('editor-panel').addEventListener('input', (e) => {
    if (!editor) return;
    const el = e.target,
      ds = el.dataset,
      d = editor.draft,
      ev = d.events.find((e) => e.id === editor.event);
    if (ds.field === 'name' || ds.field === 'start') d[ds.field] = el.value;
    if (ds.field === 'treasury') d.treasury = el.value === '' ? NaN : Number(el.value);
    if (ds.field === 'playAs') editor.playAs = el.value;
    if (ds.field === 'region') {
      editor.region = el.value;
      showEditor(true);
    }
    if (ds.field === 'owner') {
      const r = regionById.get(editor.region);
      if (r.owner === el.value) delete d.owners[r.id];
      else d.owners[r.id] = el.value;
      showEditor(true);
    }
    if (!ev) return;
    if (ds.event) {
      if (ds.event === 'countries')
        ev.countries = el.value
          .toUpperCase()
          .split(/[,，、\s]+/)
          .filter(Boolean);
      else if (ds.event.startsWith('source-')) {
        ev.source ||= {};
        ev.source[ds.event.slice(7)] = el.value;
      } else ev[ds.event] = el.value;
    }
    if (ds.opt !== undefined) {
      const opt = ev.options[Number(ds.opt)];
      opt.effects ||= {};
      if (ds.of === 'label') opt.label = el.value;
      if (ds.fx) opt.effects[ds.fx] = el.value === '' ? 0 : Number(el.value);
      if (ds.transfer) {
        const wrap = el.closest('.transfer'),
          region = wrap.querySelector('[data-transfer="region"]').value,
          owner = wrap.querySelector('[data-transfer="owner"]').value;
        const transfers = opt.effects.owners || {},
          first = Object.keys(transfers)[0];
        if (first) delete transfers[first];
        if (region) transfers[region] = owner;
        if (Object.keys(transfers).length) opt.effects.owners = transfers;
        else delete opt.effects.owners;
        wrap.querySelector('summary').textContent = '改变领地归属' + (region ? ' · 已设置' : '');
      }
    }
  });
  $('editor-panel').addEventListener('click', (e) => {
    const el = e.target.closest('[data-ed]');
    if (!el || !editor) return;
    const d = editor.draft,
      cmd = el.dataset.ed;
    try {
      switch (cmd) {
        case 'close':
          hideEditor();
          break;
        case 'tab':
          editor.tab = el.dataset.id;
          showEditor();
          break;
        case 'save': {
          const packet = savedDraft();
          if (saveLocal('scenario', packet)) toast('剧本已保存在此浏览器。');
          else {
            exportJson(packet, '纪元-剧本.json');
            toast('已导出剧本文件。');
          }
          break;
        }
        case 'apply':
          savedDraft();
          confirmStart(d, editor.playAs);
          break;
        case 'export':
          exportJson(savedDraft(), `纪元-剧本-${d.name.replace(/[\\/:*?"<>|]/g, '_')}.json`);
          toast('已生成剧本文件。');
          break;
        case 'import':
          showImport('scenario');
          break;
        case 'from-current':
          editor.draft = JSON.parse(JSON.stringify(state.scenario));
          editor.event = null;
          showEditor();
          toast('已复制当前对局的开局剧本。');
          break;
        case 'map-pick':
          pickForEditor = true;
          $('editor-panel').classList.add('hidden');
          $('map-guide').classList.add('picking');
          $('map-guide').textContent = '请点击要编辑的地图地区 · Esc 取消';
          break;
        case 'reset-owner':
          delete d.owners[editor.region];
          showEditor(true);
          break;
        case 'pick-region':
          editor.region = el.dataset.id;
          showEditor();
          break;
        case 'add-option': {
          const entry = d.events.find((ev) => ev.id === editor.event);
          if (entry && entry.options.length < 10)
            entry.options.push({ label: '另立方案', effects: {} });
          showEditor(true);
          break;
        }
        case 'remove-option': {
          const entry = d.events.find((ev) => ev.id === editor.event);
          if (entry && entry.options.length > 2) entry.options.pop();
          showEditor(true);
          break;
        }
        case 'event-back':
          editor.event = null;
          showEditor();
          break;
        case 'open-event':
          editor.event = el.dataset.id;
          showEditor();
          break;
        case 'add-event': {
          const ev = newEvent(d.start);
          d.events.push(ev);
          editor.event = ev.id;
          showEditor();
          break;
        }
        case 'remove-event':
          modal(
            '删除草稿事件',
            '剧本编辑器',
            `<p class="country-description">「${escape(d.events.find((ev) => ev.id === editor.event)?.title)}」将从当前草稿中移除。</p><div class="modal-footer"><button class="modal-button" data-cmd="close">保留</button><button class="modal-button primary" data-cmd="confirm-remove">删除</button></div>`
          );
          break;
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });
  function search(text) {
    const node = $('search-results'),
      q = text.trim().toLowerCase(),
      codes = uniqueOwners();
    const fits = codes.filter((code) => {
      const c = shownCountry(code);
      return (
        !q ||
        [c.name, c.short, c.capital, code].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(q)
        )
      );
    });
    const list = fits
      .sort((a, b) => (a === state.player ? -1 : b === state.player ? 1 : 0))
      .slice(0, 60);
    node.classList.remove('hidden');
    node.innerHTML = list.length
      ? list
          .map((code) => {
            const c = shownCountry(code);
            return `<button class="search-result" role="option" data-country="${escape(code)}"><span><i class="country-swatch" style="background:${window.ATLAS_MAP.politicalColour(code)}"></i>${escape(c.name)}</span><small>${escape(code)}</small></button>`;
          })
          .join('')
      : '<p class="search-empty">没有找到符合条件的国家</p>';
  }
  function closeSearch() {
    const searchNode = $('country-search');
    $('search-results').classList.add('hidden');
    searchNode.closest('.search-container').classList.remove('open');
    searchNode.value = '';
  }
  function chooseCountry(code, focus = true) {
    selected = code;
    selectedRegion = null;
    closeSearch();
    map.setSelection(selected, null);
    if (focus)
      map.focus(
        selected,
        null,
        ['RUS', 'CHN', 'USA', 'BRA', 'CAN', 'AUS'].includes(code) ? 2.45 : 4.1
      );
    renderPanel();
    $('country-panel').scrollTop = 0;
  }
  $('country-search').addEventListener('focus', () => {
    $('country-search').closest('.search-container').classList.add('open');
    search($('country-search').value);
  });
  $('country-search').addEventListener('input', (e) => search(e.target.value));
  $('country-search').addEventListener('keydown', (e) => {
    const first = $('search-results').querySelector('[data-country]');
    if (e.key === 'Enter' && first) {
      e.preventDefault();
      chooseCountry(first.dataset.country);
    } else if (e.key === 'ArrowDown' && first) {
      e.preventDefault();
      first.focus();
    }
  });
  $('search-results').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const node =
        e.key === 'ArrowDown'
          ? document.activeElement.nextElementSibling
          : document.activeElement.previousElementSibling;
      if (node) node.focus();
      else $('country-search').focus();
    }
  });
  document
    .querySelector('.search-symbol')
    .addEventListener('click', () => $('country-search').focus());
  $('search-results').addEventListener('click', (e) => {
    const hit = e.target.closest('[data-country]');
    if (hit) chooseCountry(hit.dataset.country);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.search-container') && !$('search-results').classList.contains('hidden'))
      closeSearch();
  });
  $('modal-backdrop').addEventListener('click', (e) => {
    if (e.target === $('modal-backdrop')) closeModal();
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cmd]');
    if (!btn) return;
    const cmd = btn.dataset.cmd;
    switch (cmd) {
      case 'close':
        closeModal();
        break;
      case 'choose-country':
        showCountryPicker();
        break;
      case 'pick-start-country':
        updateCountryPicker(btn.dataset.id);
        break;
      case 'start-country': {
        const code = $('start-country').value;
        if (hasCampaign) confirmStart(state.scenario, code);
        else {
          pendingStart = null;
          enterGame(S.create(state.scenario, code));
          map.focus(state.player, null, ['RUS', 'CHN', 'USA', 'BRA', 'CAN', 'AUS'].includes(code) ? 2.45 : 3.6);
          toast(`你现在执政${shownCountry(code).name}。从右侧「本月待办」开始。`);
        }
        break;
      }
      case 'advance':
        advance();
        break;
      case 'locate':
        map.focus(selected, null, 3.6);
        break;
      case 'return-player':
        chooseCountry(state.player);
        break;
      case 'trade':
        showTrade();
        break;
      case 'sign-trade': {
        const out = window.ATLAS_TRADE.sign(state, selected);
        if (out.ok) {
          autoSave();
          closeModal();
          render();
        }
        toast(out.message, out.ok ? 'success' : 'error');
        break;
      }
      case 'switch-player':
        confirmStart(state.scenario, selected);
        break;
      case 'government':
        showGovernment();
        break;
      case 'act':
        takeAction(btn.dataset.id);
        break;
      case 'declare': {
        const target = btn.dataset.id;
        const out = window.ATLAS_WAR.declare(state, state.player, target);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
        }
        break;
      }
      case 'slot': {
        civicsSlot = Number(btn.dataset.index);
        showGovernment();
        break;
      }
      case 'slot-close': {
        civicsSlot = null;
        showGovernment();
        break;
      }
      case 'pick-card': {
        const index = Number(btn.dataset.index);
        const cardId = btn.dataset.card || null;
        const out = window.ATLAS_CIVICS.setSlot(state, index, cardId);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          civicsSlot = null;
          autoSave();
          render();
          showGovernment();
        }
        break;
      }
      case 'appoint': {
        const out = window.ATLAS_LEADERS.appoint(state, btn.dataset.post, btn.dataset.cand);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
          showGovernment();
        }
        break;
      }
      case 'attack': {
        const out = window.ATLAS_WAR.fight(state, btn.dataset.army, btn.dataset.region);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
        }
        break;
      }
      case 'hold-line': {
        const out = window.ATLAS_WAR.holdLine(state);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
        }
        break;
      }
      case 'recruit-tpl': {
        const out = window.ATLAS_WAR.recruit(state, null, btn.dataset.tpl);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
        }
        break;
      }
      case 'retrain': {
        const out = window.ATLAS_WAR.retrain(state, btn.dataset.army, btn.dataset.tpl);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
        }
        break;
      }
      case 'stance': {
        const out = window.ATLAS_ECONOMY.setStance(state, btn.dataset.id);
        toast(out.message, out.ok ? 'success' : 'error');
        if (out.ok) {
          autoSave();
          render();
          if (modalView === 'government') showGovernment();
        }
        break;
      }
      case 'event':
        showEvent(btn.dataset.eventId);
        break;
      case 'decide':
        decide(Number(btn.dataset.index), btn.dataset.eventId);
        break;
      case 'history':
      case 'history-log':
        showHistory('log');
        break;
      case 'history-archive':
        showHistory('archive');
        break;
      case 'load-slot': {
        try {
          const game = restored(loadLocal(btn.dataset.id));
          enterGame(game);
          toast('已载入存档。');
        } catch (err) {
          toast(err.message, 'error');
        }
        break;
      }
      case 'export-save':
        exportJson(makeSave(), `纪元-存档-${state.player}-${monthOf(state)}.json`);
        toast('已生成存档文件。');
        break;
      case 'import-save':
        showImport('save');
        break;
      case 'new-default':
        confirmStart(S.defaultScenario(), state.player);
        break;
      case 'confirm-start':
        if (pendingStart) {
          const { scenario, code } = pendingStart;
          pendingStart = null;
          enterGame(S.create(scenario, code));
          toast(`新任期开始 · ${shownCountry(code).short}`);
        }
        break;
      case 'confirm-remove':
        editor.draft.events = editor.draft.events.filter((ev) => ev.id !== editor.event);
        editor.event = null;
        closeModal();
        showEditor();
        break;
    }
  });
  $('import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 6 * 1024 * 1024) throw Error('文件超过 6 MB。');
      const data = JSON.parse(await file.text());
      if (importType === 'scenario') {
        if (data.format !== 'sovereign-atlas/scenario' || data.version !== 1)
          throw Error('请选择导出的剧本 JSON 文件。');
        editor.draft = validateScenario(data.scenario);
        editor.event = null;
        editor.tab = 'basic';
        showEditor();
        toast('剧本已导入编辑器。');
      } else {
        const game = restored(data);
        enterGame(game);
        toast('已导入存档。');
      }
    } catch (err) {
      toast(err.message || '文件格式无效。', 'error');
    } finally {
      e.target.value = '';
    }
  });
  $('nav-map').onclick = () => {
    if (modalView) closeModal();
    hideEditor();
    map.startWorld();
  };
  document.querySelector('.monogram').onclick = (e) => {
    e.preventDefault();
    $('nav-map').click();
  };
  $('player-home').onclick = () => chooseCountry(state.player);
  $('modal').addEventListener('change', (e) => {
    if (e.target.id === 'start-country') updateCountryPicker(e.target.value);
    if (e.target.classList.contains('general-select')) {
      const out = window.ATLAS_LEADERS.assign(state, e.target.dataset.general, e.target.value || null);
      toast(out.message, out.ok ? 'success' : 'error');
      if (out.ok) {
        autoSave();
        render();
        showGovernment();
      }
    }
  });
  $('nav-government').onclick = showGovernment;
  $('nav-history').onclick = () => showHistory();
  $('nav-editor').onclick = () => {
    if (modalView) closeModal();
    openEditor();
  };
  $('help-button').onclick = showHelp;
  $('sources-button').onclick = showSources;
  $('save-button').onclick = saveManual;
  $('load-button').onclick = showSaves;
  $('advance-button').onclick = advance;
  $('zoom-in').onclick = () => map.zoom(1.36);
  $('zoom-out').onclick = () => map.zoom(1 / 1.36);
  $('reset-view').onclick = () => map.startWorld();
  $('focus-player').onclick = () => chooseCountry(state.player);
  $('legend-toggle').onclick = () => {
    const hidden = $('map-legend').classList.toggle('hidden');
    $('legend-toggle').setAttribute('aria-expanded', String(!hidden));
    $('legend-toggle').querySelector('span').textContent = hidden ? '⌄' : '⌃';
  };
  document.querySelectorAll('[data-mode]').forEach(
    (btn) =>
      (btn.onclick = () => {
        map.mode = btn.dataset.mode;
        for (const other of document.querySelectorAll('[data-mode]')) {
          other.classList.toggle('selected', other === btn);
          other.setAttribute('aria-pressed', String(other === btn));
        }
        map.request();
        renderLegend();
        renderTime();
      })
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modalView) closeModal();
      else if (pickForEditor) showEditor();
      else if (!$('editor-panel').classList.contains('hidden')) hideEditor();
      else closeSearch();
      return;
    }
    if (modalView && e.key === 'Tab') {
      const focusable = Array.from(
        $('modal').querySelectorAll('button:not(:disabled),a[href],summary,input,select,textarea')
      ).filter((el) => el.getClientRects().length);
      const a = focusable[0],
        b = focusable.at(-1);
      if (e.shiftKey && (document.activeElement === a || document.activeElement === $('modal'))) {
        e.preventDefault();
        b?.focus();
      } else if (!e.shiftKey && document.activeElement === b) {
        e.preventDefault();
        a?.focus();
      }
      return;
    }
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.matches('input,textarea,select') ||
      modalView ||
      !$('editor-panel').classList.contains('hidden')
    )
      return;
    if (e.key === '/') {
      e.preventDefault();
      $('country-search').focus();
    } else if (e.key.toLowerCase() === 'f') {
      map.startWorld();
    } else if (e.target !== $('world-map') && (e.key === '+' || e.key === '=')) {
      map.zoom(1.3);
    } else if (e.target !== $('world-map') && e.key === '-') {
      map.zoom(1 / 1.3);
    }
  });
  if (window.innerWidth < 600) $('legend-toggle').click();
  render();
  const launchNotice = $('launch-notice');
  if (launchNotice) setTimeout(() => launchNotice.remove(), 4500);
  if (!hasCampaign)
    setTimeout(() => {
      if (!hasCampaign && !modalView) showCountryPicker();
    }, 320);
})();
