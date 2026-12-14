/* Robinson projection tables (5-degree intervals). All linework remains geographic. */
(() => {
  'use strict';
  const X = [
    1, 0.9986, 0.9954, 0.99, 0.9822, 0.973, 0.96, 0.9427, 0.9216, 0.8962, 0.8679, 0.835, 0.7986,
    0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.5322,
  ];
  const Y = [
    0, 0.062, 0.124, 0.186, 0.248, 0.31, 0.372, 0.434, 0.4958, 0.5571, 0.6176, 0.6769, 0.7346,
    0.7903, 0.8435, 0.8936, 0.9394, 0.9761, 1,
  ];
  const worldHeight = 91.27;
  function coefficients(lat) {
    const p = Math.min(90, Math.abs(lat)) / 5;
    const i = Math.min(17, Math.floor(p));
    const f = p - i;
    return [X[i] + (X[i + 1] - X[i]) * f, Y[i] + (Y[i + 1] - Y[i]) * f];
  }
  function project(lon, lat) {
    const [x, y] = coefficients(lat);
    return [lon * x, -Math.sign(lat) * y * worldHeight];
  }
  function unproject(x, y) {
    const target = Math.abs(y) / worldHeight;
    if (target > 1) return null;
    let i = 0;
    while (i < 17 && Y[i + 1] < target) i++;
    const fraction = (target - Y[i]) / (Y[i + 1] - Y[i]);
    const lat = -(i + fraction) * 5 * Math.sign(y),
      lon = x / (X[i] + (X[i + 1] - X[i]) * fraction);
    return Math.abs(lon) <= 180.001 ? [lon, lat] : null;
  }
  const colours = {
    FRA: '#a9bfb7',
    GBR: '#c99e8f',
    DEU: '#adb0b4',
    RUS: '#b9c5a2',
    AUT: '#d3b584',
    HUN: '#d3b584',
    OTT: '#c2b693',
    ITA: '#aab99a',
    CHN: '#d7bc81',
    JPN: '#caa6a1',
    USA: '#a3b7be',
    BRA: '#a7b898',
    ARG: '#afc4c4',
    MEX: '#bfad90',
    ESP: '#d3b882',
    POR: '#b4b794',
    BEL: '#cebb8b',
    NLD: '#d0a98b',
    DNK: '#c6a093',
    NOR: '#afb7bd',
    SWE: '#c2c3a0',
    CHE: '#caab9c',
    CAN: '#cba996',
    AUS: '#cba996',
    NZL: '#cba996',
    ZAF: '#cba996',
    IND: '#d7b191',
    EGY: '#d0b79a',
    PER: '#c4b0a1',
    IRN: '#c4b0a1',
    SIA: '#beaaa9',
    THA: '#beaaa9',
    ETH: '#b7a17d',
    AFG: '#bbb197',
    CHL: '#b5b6a3',
    COL: '#d0b883',
    PERU: '#c7a997',
    ECU: '#b8b2a1',
    VEN: '#bea987',
    BOL: '#b5aa98',
    PRY: '#bcba92',
    URY: '#b4beb0',
    CUB: '#adbc9e',
    HAY: '#beb393',
    NEP: '#d0b691',
    BHU: '#b8be9e',
    SER: '#c0ad9b',
    SRB: '#c0ad9b',
    GRC: '#99b7bd',
    BGR: '#adba9f',
    ROU: '#d0bf96',
    ALB: '#c3a094',
    MNE: '#b6ada7',
    SAU: '#c5b491',
    ANT: '#e1e0d4',
    ATA: '#e1e0d4',
    NEUTRAL: '#d3cfbb',
  };
  const fallback = [
    '#c2b394',
    '#b6bba3',
    '#c8b5a8',
    '#cabe9d',
    '#b4bdb4',
    '#b4b1a0',
    '#b3b9c0',
    '#c8b09a',
  ];
  function politicalColour(code) {
    if (colours[code]) return colours[code];
    let n = 0;
    for (const c of String(code)) n = (n * 33 + c.charCodeAt(0)) >>> 0;
    return fallback[n % fallback.length];
  }
  function economyColour(value) {
    return value >= 78 ? '#779381' : value >= 59 ? '#a3b7a0' : value >= 40 ? '#c2c8a7' : '#d6c8a9';
  }
  const seas = [
    ['北 大 西 洋', -42, 34],
    ['南 大 西 洋', -20, -28],
    ['太 平 洋', -133, 1],
    ['太 平 洋', 150, -11],
    ['印 度 洋', 75, -31],
    ['北 冰 洋', 55, 79],
    ['南 冰 洋', 25, -63],
  ];
  const worldLabels = [
    ['RUS', '俄罗斯帝国', 89, 58, 1],
    ['CHN', '中华民国', 104, 35, 0.75],
    ['USA', '美利坚合众国', -101, 39, 0.7],
    ['BRA', '巴西', -51, -9, 0.72],
    ['CAN', '加拿大', -105, 60, 0.65],
    ['AUS', '澳大利亚', 134, -24, 0.64],
    ['GBR', '英属印度', 77.5, 23, 0.66],
    ['FRA', '法属西非', -2, 17, 0.72],
    ['ARG', '阿根廷', -66, -39, 0.86],
    ['JPN', '日本', 137, 37, 1.25],
    ['GBR', '英国', -3, 56, 1.65],
    ['FRA', '法国', 2.5, 46.6, 1.38],
    ['DEU', '德意志帝国', 10.7, 51.3, 1.9],
    ['AUT', '奥匈帝国', 17.8, 47.7, 2.1],
    ['OTT', '奥斯曼帝国', 37.5, 38.3, 1.83],
    ['ITA', '意大利', 12.3, 42, 2.3],
    ['MEX', '墨西哥', -103, 24, 1.25],
    ['ZAF', '南非联邦', 25, -29, 1.58],
    ['NLD', '荷属东印度', 117, -3, 1.4],
    ['IRN', '波斯', 54, 33, 1.67],
  ];
  function geometryPath(geometry, kind = 'polygon') {
    const path = new Path2D();
    if (!geometry) return path;
    const type = geometry.type,
      c = geometry.coordinates;
    const lines =
      type === 'Polygon'
        ? c
        : type === 'MultiPolygon'
          ? c.flat(1)
          : type === 'LineString'
            ? [c]
            : type === 'MultiLineString'
              ? c
              : [];
    for (const line of lines) {
      if (line.length < 2) continue;
      const points = [];
      let prev = line[0][0],
        min = prev,
        max = prev;
      for (const [lon, lat] of line) {
        let next = lon;
        if (lon === 180 && prev === -180 && Math.abs(lat) > 88) next = 180;
        else {
          while (next - prev > 180) next -= 360;
          while (next - prev < -180) next += 360;
        }
        min = Math.min(min, next);
        max = Math.max(max, next);
        points.push([next, lat]);
        prev = next;
      }
      const shifts = [0];
      if (max > 180) shifts.push(-360);
      if (min < -180) shifts.push(360);
      for (const shift of shifts) {
        points.forEach(([lon, lat], i) => {
          const p = project(lon + shift, lat);
          if (!i) path.moveTo(...p);
          else path.lineTo(...p);
        });
        if (kind === 'polygon') path.closePath();
      }
    }
    return path;
  }
  function boundary() {
    const p = new Path2D();
    p.moveTo(...project(-180, -90));
    for (let lat = -88; lat <= 90; lat += 2) p.lineTo(...project(-180, lat));
    for (let lat = 90; lat >= -90; lat -= 2) p.lineTo(...project(180, lat));
    p.closePath();
    return p;
  }
  function gridlines() {
    const p = new Path2D();
    for (let lat = -75; lat < 90; lat += 15) {
      p.moveTo(...project(-180, lat));
      p.lineTo(...project(180, lat));
    }
    for (let lon = -165; lon < 180; lon += 15) {
      p.moveTo(...project(lon, -90));
      for (let lat = -88; lat <= 90; lat += 2) p.lineTo(...project(lon, lat));
    }
    return p;
  }
  function regionExtent(region) {
    const shape = region.geometry;
    const rings =
      shape.type === 'MultiPolygon' ? shape.coordinates.map((p) => p[0]) : [shape.coordinates[0]];
    let minX = 180,
      minY = 90,
      maxX = -180,
      maxY = -90;
    // Bounding box across every ring, not just the biggest, so islands count too.
    for (const ring of rings) {
      for (const [x, y] of ring) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    const best = rings.reduce((a, b) => (a.length > b.length ? a : b));
    let cx = 0,
      cy = 0;
    for (const [x, y] of best) {
      cx += x;
      cy += y;
    }
    cx /= best.length || 1;
    cy /= best.length || 1;
    return {
      center: [(minX + maxX) / 2, (minY + maxY) / 2],
      size: (maxX - minX) * (maxY - minY),
      bbox: [minX, minY, maxX, maxY],
    };
  }
  function regionAnchor(region) {
    if (Array.isArray(region.label)) return region.label;
    return regionExtent(region).center;
  }
  function coordLabel(c) {
    return `${Math.abs(c[1]).toFixed(1)}°${c[1] >= 0 ? 'N' : 'S'}  /  ${Math.abs(c[0]).toFixed(1)}°${c[0] >= 0 ? 'E' : 'W'}`;
  }
  class WorldMap {
    constructor(canvas, geo, readState, onPick) {
      this.canvas = canvas;
      this.geo = geo;
      this.readState = readState;
      this.onPick = onPick;
      this.ctx = canvas.getContext('2d');
      this.hit = document.createElement('canvas').getContext('2d');
      this.view = { x: 0, y: -4, z: 1 };
      this.boundary = boundary();
      this.grid = gridlines();
      this.items = geo.regions.map((region) => {
        const extent = regionExtent(region);
        const [x0, y0, x1, y1] = extent.bbox;
        const a = project(x0, y0);
        const b = project(x1, y1);
        return {
          region,
          path: geometryPath(region.geometry),
          anchor: Array.isArray(region.label) ? region.label : extent.center,
          size: extent.size,
          // projected bounds, used to skip provinces that are off screen
          bounds: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])],
        };
      });
      this.rivers = new Path2D();
      this.lakes = new Path2D();
      for (const r of geo.rivers || []) this.rivers.addPath(geometryPath(r.geometry, 'line'));
      for (const l of geo.lakes || []) this.lakes.addPath(geometryPath(l.geometry));
      this.waterLabels = [...(geo.rivers || []), ...(geo.lakes || [])]
        .map((feature) => {
          const shape = feature.geometry;
          const curves =
            shape.type === 'LineString'
              ? [shape.coordinates]
              : shape.type === 'MultiPolygon'
                ? shape.coordinates.map((p) => p[0])
                : shape.coordinates;
          const main = curves.reduce((a, b) => (a.length > b.length ? a : b), []);
          return { name: feature.name, point: main[Math.floor(main.length * 0.47)] };
        })
        .filter((f) => f.point && f.name);
      this.mode = 'political';
      this.pointers = new Map();
      this.viewTick = 0;
      this.hover = null;
      this.activeRegion = null;
      this.selected = 'FRA';
      this.player = 'FRA';
      this.hoverFrame = 0;
      this.resize = new ResizeObserver(() => this.resizeCanvas());
      this.resize.observe(canvas);
      this.bind();
      if (geo.relief) this.useRelief(geo.relief);
      this.resizeCanvas();
    }
    /** The hillshade is 300 KB of base64, so it is fetched only when the
     *  terrain view is actually opened. */
    useRelief(source) {
      if (!source || this.relief) return;
      let url = String(source).trim();
      // Accept both a raw data URL and a JSON-quoted one.
      if (url.startsWith('"') && url.endsWith('"')) {
        try {
          url = JSON.parse(url);
        } catch {
          url = url.slice(1, -1);
        }
      }
      if (!url.startsWith('data:image')) return;
      this.relief = new Image();
      this.relief.onload = () => this.request();
      this.relief.src = url;
    }
    ensureRelief() {
      if (this.relief || this.reliefLoading) return;
      this.reliefLoading = true;
      const inline = document.getElementById('relief-inline');
      if (inline?.textContent?.trim()) {
        this.useRelief(inline.textContent.trim());
        return;
      }
      if (window.ATLAS_RELIEF) {
        this.useRelief(window.ATLAS_RELIEF);
        return;
      }
      const script = document.createElement('script');
      script.src = 'relief.js';
      script.onload = () => {
        this.reliefLoading = false;
        if (window.ATLAS_RELIEF) this.useRelief(window.ATLAS_RELIEF);
      };
      script.onerror = () => {
        this.reliefLoading = false;
        this.reliefUnavailable = true;
      };
      document.head.append(script);
    }
    owner(item) {
      return this.readState().owners[item.region.id] || item.region.owner;
    }
    setSelection(code, region) {
      this.selected = code;
      this.activeRegion = region || null;
      this.request();
    }
    startWorld() {
      this.view = { x: 0, y: -4, z: 1 };
      this.request();
    }
    resizeCanvas() {
      const r = this.canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.w = r.width;
      this.h = r.height;
      this.d = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.w * this.d);
      this.canvas.height = Math.round(this.h * this.d);
      this.fit = Math.max(0.3, Math.min((this.w - 19) / 360, (this.h - 32) / 182.5));
      this.request();
    }
    request() {
      if (this.viewTick) return;
      this.viewTick = requestAnimationFrame(() => {
        this.viewTick = 0;
        this.paint();
      });
    }
    position(point) {
      const s = this.fit * this.view.z;
      return [(point[0] - this.view.x) * s + this.w / 2, (point[1] - this.view.y) * s + this.h / 2];
    }
    fromScreen(x, y) {
      const s = this.fit * this.view.z;
      return [(x - this.w / 2) / s + this.view.x, (y - this.h / 2) / s + this.view.y];
    }
    local(e) {
      const b = this.canvas.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    }
    clamp() {
      this.view.x = Math.max(-178, Math.min(178, this.view.x));
      this.view.y = Math.max(-87, Math.min(87, this.view.y));
    }
    zoom(factor, at) {
      const [x, y] = at || [this.w / 2, this.h / 2],
        p = this.fromScreen(x, y);
      const z = Math.max(0.82, Math.min(19, this.view.z * factor));
      this.view.z = z;
      const s = this.fit * z;
      this.view.x = p[0] - (x - this.w / 2) / s;
      this.view.y = p[1] - (y - this.h / 2) / s;
      this.clamp();
      this.hideHover();
      this.request();
    }
    focus(code, coord, level = 3) {
      const item = this.items.find((r) => this.owner(r) === code);
      const c = coord || window.ATLAS_SIM.getCountry(code).coords || item?.anchor;
      if (!c) return;
      const p = project(...c);
      this.view = { x: p[0], y: p[1], z: Math.max(1, level) };
      this.hideHover();
      this.request();
    }
    colour(code) {
      if (this.mode === 'terrain') return '#d0cbb0';
      if (this.mode === 'economy') {
        const state = this.readState();
        const value =
          code === state.player
            ? state.industry
            : window.ATLAS_SIM.getCountry(code).initial?.industry || 30;
        return economyColour(value);
      }
      return politicalColour(code);
    }
    find(x, y) {
      const p = this.fromScreen(x, y);
      if (!unproject(...p)) return null;
      for (let i = this.items.length - 1; i >= 0; i--) {
        if (this.hit.isPointInPath(this.items[i].path, ...p, 'evenodd')) return this.items[i];
      }
      return null;
    }
    choose(item) {
      if (!item) return;
      this.onPick(item.region, this.owner(item));
      this.request();
    }
    bind() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        c.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, this.local(e));
        this.dragged = this.pointers.size > 1;
        this.startPoint = this.local(e);
        this.hideHover();
        c.classList.add('dragging');
      });
      c.addEventListener('pointermove', (e) => {
        const p = this.local(e),
          old = this.pointers.get(e.pointerId);
        if (!old) {
          if (e.pointerType !== 'touch') this.hoverAt(p);
          return;
        }
        if (this.pointers.size === 2) {
          const [, other] = Array.from(this.pointers).find(([id]) => id !== e.pointerId);
          const a = Math.hypot(old[0] - other[0], old[1] - other[1]);
          const b = Math.hypot(p[0] - other[0], p[1] - other[1]);
          if (a > 2) this.zoom(b / a, [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2]);
          this.dragged = true;
        } else {
          const s = this.fit * this.view.z;
          if (Math.hypot(p[0] - this.startPoint[0], p[1] - this.startPoint[1]) > 4)
            this.dragged = true;
          if (this.dragged) {
            this.view.x -= (p[0] - old[0]) / s;
            this.view.y -= (p[1] - old[1]) / s;
            this.clamp();
            this.request();
          }
        }
        this.pointers.set(e.pointerId, p);
      });
      const end = (e, allow) => {
        if (!this.pointers.has(e.pointerId)) return;
        const p = this.local(e);
        if (allow && !this.dragged && this.pointers.size === 1) this.choose(this.find(...p));
        this.pointers.delete(e.pointerId);
        if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
        if (!this.pointers.size) c.classList.remove('dragging');
      };
      c.addEventListener('pointerup', (e) => end(e, true));
      c.addEventListener('pointercancel', (e) => end(e, false));
      c.addEventListener('lostpointercapture', (e) => {
        this.pointers.delete(e.pointerId);
        if (!this.pointers.size) c.classList.remove('dragging');
      });
      c.addEventListener('pointerleave', () => this.hideHover());
      c.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0028), this.local(e));
        },
        { passive: false }
      );
      c.addEventListener('dblclick', (e) => {
        const p = this.local(e);
        this.zoom(1.85, p);
      });
      c.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault();
          const d = 15 / this.view.z;
          if (e.key === 'ArrowLeft') this.view.x -= d;
          if (e.key === 'ArrowRight') this.view.x += d;
          if (e.key === 'ArrowUp') this.view.y -= d;
          if (e.key === 'ArrowDown') this.view.y += d;
          this.clamp();
          this.request();
        } else if (e.key === '+' || e.key === '=') this.zoom(1.3);
        else if (e.key === '-') this.zoom(1 / 1.3);
        else if (e.key.toLowerCase() === 'f') this.startWorld();
        else if (e.key === 'Enter') this.choose(this.find(this.w / 2, this.h / 2));
      });
    }
    hideHover() {
      cancelAnimationFrame(this.hoverFrame);
      this.hover = null;
      document.getElementById('map-tooltip').classList.add('hidden');
      this.request();
    }
    hoverAt(p) {
      cancelAnimationFrame(this.hoverFrame);
      this.hoverFrame = requestAnimationFrame(() => {
        const coords = unproject(...this.fromScreen(...p));
        const node = document.getElementById('map-coordinate');
        if (coords) node.textContent = coordLabel(coords);
        const item = this.find(...p),
          tip = document.getElementById('map-tooltip');
        const changed = this.hover !== item;
        this.hover = item;
        this.canvas.style.cursor = item ? 'pointer' : 'grab';
        if (!item) {
          tip.classList.add('hidden');
          if (changed) this.request();
          return;
        }
        const country = window.ATLAS_SIM.getCountry(this.owner(item));
        const title = document.createElement('strong'),
          sub = document.createElement('small');
        title.textContent = item.region.name;
        sub.textContent = `${country.short || country.name} · 点击查看`;
        tip.replaceChildren(title, sub);
        tip.classList.remove('hidden');
        tip.style.left = Math.max(5, Math.min(this.w - tip.offsetWidth - 5, p[0] + 14)) + 'px';
        tip.style.top = Math.max(4, Math.min(this.h - tip.offsetHeight - 4, p[1] + 13)) + 'px';
        if (changed) this.request();
      });
    }
    paint() {
      if (!this.w || !this.h) return;
      const ctx = this.ctx,
        d = this.d,
        w = this.w,
        h = this.h,
        s = this.fit * this.view.z;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const water = ctx.createLinearGradient(0, 0, w, h);
      water.addColorStop(0, '#e4e9df');
      water.addColorStop(0.53, '#d6e1d7');
      water.addColorStop(1, '#dce3d8');
      ctx.fillStyle = water;
      ctx.fillRect(0, 0, w, h);
      const grain = ctx.createRadialGradient(
        w * 0.48,
        h * 0.45,
        0,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.7
      );
      grain.addColorStop(0, 'rgba(254,248,222,.10)');
      grain.addColorStop(1, 'rgba(92,113,105,.11)');
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(s, s);
      ctx.translate(-this.view.x, -this.view.y);
      ctx.clip(this.boundary);
      ctx.strokeStyle = '#83968955';
      ctx.lineWidth = 0.46 / s;
      ctx.setLineDash([2.6 / s, 3.4 / s]);
      ctx.stroke(this.grid);
      ctx.setLineDash([]);
      const owners = this.readState().owners;
      // Only provinces intersecting the viewport are filled/stroked. At world
      // zoom this keeps almost everything; zoomed in it drops most of 238.
      const tl = this.fromScreen(0, 0),
        br = this.fromScreen(w, h);
      const view = [Math.min(tl[0], br[0]), Math.min(tl[1], br[1]), Math.max(tl[0], br[0]), Math.max(tl[1], br[1])];
      const visible = [];
      for (const item of this.items) {
        const b = item.bounds;
        if (b[2] < view[0] || b[0] > view[2] || b[3] < view[1] || b[1] > view[3]) continue;
        visible.push(item);
        ctx.fillStyle = this.colour(owners[item.region.id] || item.region.owner);
        ctx.fill(item.path, 'evenodd');
      }
      this.visibleCount = visible.length;
      if (this.mode === 'terrain') this.ensureRelief();
      if (this.relief?.complete && this.relief.naturalWidth) this.drawRelief(ctx);
      ctx.strokeStyle = '#776f59a8';
      ctx.lineWidth = (this.view.z > 4 ? 0.75 : 0.57) / s;
      ctx.lineJoin = 'round';
      for (const item of visible) ctx.stroke(item.path);
      ctx.strokeStyle = this.mode === 'terrain' ? '#6e989b9e' : '#7e9e9a8a';
      ctx.lineWidth = (this.view.z > 2 ? 0.75 : 0.45) / s;
      ctx.stroke(this.rivers);
      ctx.fillStyle = '#c2d6cd';
      ctx.fill(this.lakes, 'evenodd');
      ctx.strokeStyle = '#8aa69b99';
      ctx.lineWidth = 0.4 / s;
      ctx.stroke(this.lakes);
      for (const item of visible) {
        const code = owners[item.region.id] || item.region.owner;
        if (code === this.readState().player) {
          ctx.strokeStyle = '#304f3c';
          ctx.lineWidth = 2.1 / s;
          ctx.stroke(item.path);
        } else if (code === this.selected && code !== 'ANT') {
          ctx.strokeStyle = '#a07937';
          ctx.lineWidth = 1.6 / s;
          ctx.stroke(item.path);
        }
      }
      if (this.hover) {
        ctx.fillStyle = 'rgba(254,239,190,.27)';
        ctx.fill(this.hover.path, 'evenodd');
        ctx.strokeStyle = '#67583c';
        ctx.lineWidth = 1.35 / s;
        ctx.stroke(this.hover.path);
      }
      ctx.restore();
      ctx.save();
      ctx.setTransform(d, 0, 0, d, 0, 0);
      this.drawArmies(ctx);
      this.drawRoutes(ctx);
      this.drawLabels(ctx);
      this.drawCompass(ctx);
      this.drawTicks(ctx);
      ctx.restore();
      document.getElementById('zoom-percent').textContent = Math.round(this.view.z * 100) + '%';
      const km = (34 / s) * 111;
      document.getElementById('scale-text').textContent =
        '约 ' +
        Math.max(
          10,
          Math.round(km / (km > 1000 ? 250 : km > 200 ? 50 : 10)) *
            (km > 1000 ? 250 : km > 200 ? 50 : 10)
        ).toLocaleString() +
        ' km';
    }
    drawRelief(ctx) {
      if (!this.reliefTexture) {
        const img = this.relief,
          texture = document.createElement('canvas');
        texture.width = img.naturalWidth;
        texture.height = Math.round((texture.width * worldHeight) / 180);
        const paint = texture.getContext('2d');
        paint.fillStyle = '#fff';
        paint.fillRect(0, 0, texture.width, texture.height);
        for (let row = 0; row < texture.height; row++) {
          const y = (((row + 0.5) / texture.height) * 2 - 1) * worldHeight,
            lat = unproject(0, y)[1],
            ratio = coefficients(lat)[0];
          const sourceRow = Math.min(
            img.naturalHeight - 1,
            Math.max(0, ((90 - lat) * img.naturalHeight) / 180 - 0.5)
          );
          paint.drawImage(
            img,
            0,
            sourceRow,
            img.naturalWidth,
            1,
            ((1 - ratio) * texture.width) / 2,
            row,
            ratio * texture.width,
            1
          );
        }
        this.reliefTexture = texture;
        this.landClip = new Path2D();
        for (const item of this.items) this.landClip.addPath(item.path);
      }
      ctx.save();
      ctx.clip(this.landClip, 'evenodd');
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = this.mode === 'terrain' ? 0.92 : 0.57;
      ctx.drawImage(this.reliefTexture, -180, -worldHeight, 360, 2 * worldHeight);
      ctx.restore();
    }
    drawArmies(ctx) {
      const war = window.ATLAS_WAR;
      if (!war) return;
      const state = this.readState();
      let armies = [];
      try {
        armies = Object.values(state.war?.armies || {});
      } catch {
        return;
      }
      if (!armies.length) return;
      const byRegion = new Map();
      for (const army of armies) {
        if (army.divisions <= 0) continue;
        if (!byRegion.has(army.region)) byRegion.set(army.region, []);
        byRegion.get(army.region).push(army);
      }
      const player = state.player;
      for (const [regionId, group] of byRegion) {
        const item = this.items.find((entry) => entry.region.id === regionId);
        if (!item) continue;
        const point = this.position(project(...item.anchor));
        if (point[0] < 12 || point[0] > this.w - 12 || point[1] < 12 || point[1] > this.h - 12)
          continue;
        const mine = group.some((army) => army.owner === player);
        const divisions = group.reduce((n, army) => n + army.divisions, 0);
        const owner = group[0].owner;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(point[0] - 15, point[1] - 8, 30, 16, 3);
        ctx.fillStyle = mine ? 'rgba(58,84,62,.92)' : 'rgba(126,74,58,.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(250,246,232,.85)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = '#fbf6e8';
        ctx.font = '10px "Segoe UI",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(divisions), point[0], point[1] + 0.5);
        ctx.restore();
      }
    }
    drawRoutes(ctx) {
      const state = this.readState(),
        contracts = window.ATLAS_TRADE?.active(state) || [];
      if (!contracts.length) return;
      const anchor = (code) =>
        window.ATLAS_SIM.getCountry(code).coords ||
        this.items.find((item) => this.owner(item) === code)?.anchor;
      const start = anchor(state.player);
      if (!start) return;
      ctx.save();
      ctx.strokeStyle = '#8e7445';
      ctx.lineWidth = 1.45;
      ctx.setLineDash([4, 3]);
      for (const [code] of contracts) {
        const end = anchor(code);
        if (!end) continue;
        let dx = end[0] - start[0];
        if (dx > 180) dx -= 360;
        if (dx < -180) dx += 360;
        ctx.beginPath();
        let prev = null;
        for (let i = 0; i <= 64; i++) {
          const t = i / 64,
            lon = ((start[0] + dx * t + 540) % 360) - 180,
            lat =
              start[1] +
              (end[1] - start[1]) * t +
              Math.sin(t * Math.PI) * Math.min(10, Math.abs(dx) * 0.09);
          const point = this.position(project(lon, Math.min(85, lat)));
          if (!prev || Math.abs(lon - prev[0]) > 180) ctx.moveTo(...point);
          else ctx.lineTo(...point);
          prev = [lon, lat];
        }
        ctx.stroke();
        const endpoint = this.position(project(...end));
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(...endpoint, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f3e5b7';
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([4, 3]);
      }
      ctx.restore();
    }
    drawLabels(ctx) {
      const z = this.view.z,
        w = this.w,
        h = this.h,
        placed = [];
      const visible = (x, y) => x > 7 && x < w - 7 && y > 9 && y < h - 9;
      const family = '"STSong","Songti SC","SimSun",Georgia,serif';
      function text(str, x, y, size, colour, italic = false, spacing = 0) {
        if (!visible(x, y)) return false;
        ctx.font = `${italic ? 'italic ' : ''}${size}px ${family}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
        const length = ctx.measureText(str).width + 4;
        const box = [x - length / 2, y - size * 0.55, x + length / 2, y + size * 0.55];
        if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]))
          return false;
        placed.push(box);
        ctx.lineWidth = 2.1;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(245,241,218,.42)';
        ctx.strokeText(str, x, y);
        ctx.fillStyle = colour;
        ctx.fillText(str, x, y);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        return true;
      }
      const chosen = this.readState();
      const compact = w < 560 || h < 340;
      const capital = window.ATLAS_SIM.getCountry(this.selected);
      if (capital?.coords) {
        const q = this.position(project(...capital.coords));
        if (visible(...q)) {
          ctx.beginPath();
          ctx.arc(q[0], q[1], 7, 0, Math.PI * 2);
          ctx.fillStyle = '#f9e6aa8c';
          ctx.fill();
          ctx.strokeStyle = '#8d6b3e';
          ctx.lineWidth = 0.85;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(q[0], q[1], 2.6, 0, Math.PI * 2);
          ctx.fillStyle = '#6b5030';
          ctx.fill();
          text(capital.capital || capital.short, q[0], q[1] - 13, 11, '#53472e');
        }
      }
      if (z < 3.8 && !(compact && z > 1.5))
        for (const [code, name, lon, lat, minZoom] of worldLabels) {
          if (z < minZoom || (this.w < 430 && z < 1.3 && name.length > 4)) continue;
          const p = this.position(project(lon, lat));
          const under = this.find(...p);
          if (!under) continue;
          const actual = this.owner(under);
          const label =
            chosen.owners[under.region.id] && actual !== code
              ? window.ATLAS_SIM.getCountry(actual).short
              : name;
          text(
            label,
            ...p,
            Math.min(13, 9.2 + Math.log2(z) * 1.35),
            '#535a48',
            false,
            z > 1.8 ? 1 : 1.5
          );
        }
      if (z >= 2.1) {
        const items = this.items
          .map((it) => ({ it, priority: this.owner(it) === this.selected ? 1 : 0 }))
          .sort((a, b) => b.priority - a.priority || b.it.size - a.it.size);
        let drawn = 0;
        const budget = compact ? 9 : 80;
        for (const { it } of items) {
          if (drawn >= budget) break;
          const p = this.position(project(...it.anchor));
          if (!visible(...p)) continue;
          const reg = it.region;
          const owner = this.owner(it),
            country = window.ATLAS_SIM.getCountry(owner);
          const label = (reg.name || country.short).replace(/\s*\([^)]*\)\s*/g, '');
          if (compact && z < 3.4 && label.length > 5 && !(it.region.id === this.activeRegion)) continue;
          if (compact && z < 2.6 && it.size < 9) continue;
          if (text(label, ...p, Math.min(13, 9.6 + Math.log2(z) * 0.7), '#505844')) drawn++;
        }
      }
      if (z >= 2.65) {
        const seen = new Set();
        for (const item of this.items) {
          const code = this.owner(item);
          if (seen.has(code) || code === this.selected) continue;
          seen.add(code);
          const c = window.ATLAS_SIM.getCountry(code);
          if (!c.coords) continue;
          const p = this.position(project(...c.coords));
          if (!visible(...p)) continue;
          ctx.fillStyle = '#76654c';
          ctx.beginPath();
          ctx.arc(...p, 1.9, 0, Math.PI * 2);
          ctx.fill();
          if (z > 4.2 && !compact) text(c.capital, p[0] + 3, p[1] - 8, 9, '#6a6857');
        }
      }
      if (z > 4.3 && !(compact && z < 5)) {
        for (const river of this.waterLabels) {
          const p = this.position(project(...river.point));
          if (visible(...p)) text(river.name, ...p, 9, '#607f82', true);
        }
      }
      for (const [name, lon, lat] of seas) {
        const p = this.position(project(lon, lat));
        text(name, ...p, z > 2.1 ? 12 : 10, '#778d85', true, 2);
      }
    }
    drawCompass(ctx) {
      if (this.w < 450 || this.h < 235 || this.view.z > 3) return;
      const x = this.w - 43,
        y = 79;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = '#758071';
      ctx.fillStyle = '#758071';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const l = i % 2 ? 10 : 22;
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.beginPath();
        ctx.moveTo(0, -l);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(0, 2);
        ctx.lineTo(2.5, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -l);
        ctx.lineTo(0, 2);
        ctx.lineTo(2.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.textAlign = 'center';
      ctx.font = '9px Georgia,serif';
      ctx.fillText('N', 0, -26);
      ctx.restore();
    }
    drawTicks(ctx) {
      const w = this.w,
        h = this.h;
      ctx.save();
      ctx.strokeStyle = '#7e8a7666';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let x = 13; x < w - 10; x += 15) {
        const l = ((x - 13) / 15) % 5 === 0 ? 5 : 2.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, l);
        ctx.moveTo(x, h);
        ctx.lineTo(x, h - l);
      }
      for (let y = 13; y < h - 10; y += 15) {
        const l = ((y - 13) / 15) % 5 === 0 ? 5 : 2.5;
        ctx.moveTo(0, y);
        ctx.lineTo(l, y);
        ctx.moveTo(w, y);
        ctx.lineTo(w - l, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    postcard(code) {
      const c = window.ATLAS_SIM.getCountry(code);
      const first = this.items.find((i) => this.owner(i) === code);
      const center = c.coords || first?.anchor;
      if (!center) return '';
      const canvas = document.createElement('canvas');
      canvas.width = 790;
      canvas.height = 320;
      const ctx = canvas.getContext('2d');
      const p = project(...center);
      ctx.fillStyle = '#bdcec2';
      ctx.fillRect(0, 0, 790, 320);
      ctx.translate(400, 147);
      const s = 10;
      ctx.scale(s, s);
      ctx.translate(-p[0], -p[1]);
      ctx.strokeStyle = '#8b9c8866';
      ctx.lineWidth = 0.08;
      ctx.stroke(this.grid);
      for (const it of this.items) {
        const owner = this.owner(it);
        ctx.fillStyle = owner === code ? politicalColour(code) : '#cecbbb';
        ctx.fill(it.path, 'evenodd');
        ctx.strokeStyle = '#7b7d69';
        ctx.lineWidth = 0.08;
        ctx.stroke(it.path);
      }
      ctx.strokeStyle = '#829f9b';
      ctx.lineWidth = 0.09;
      ctx.stroke(this.rivers);
      ctx.fillStyle = '#a4bbb1';
      ctx.fill(this.lakes, 'evenodd');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.strokeStyle = '#685a3a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(400, 147, 8, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(400, 147, 2.8, 0, 2 * Math.PI);
      ctx.fillStyle = '#685a3a';
      ctx.fill();
      ctx.font = '16px Georgia,"SimSun",serif';
      ctx.fillText(c.capital || c.short, 416, 151);
      return canvas.toDataURL('image/jpeg', 0.83);
    }
  }
  window.ATLAS_MAP = { WorldMap, politicalColour, economyColour, coordLabel };
})();
