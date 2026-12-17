// Proteinmax newsletter PSD builder (proteinmax_nsl_creator skill).
// Writes: layered PSD (editable text layers), preview JPG, lossless PNG slices + manifest.json.
// Final slice compression, CSV and preview HTML are done by optimize_slices.py.
require('ag-psd/initialize-canvas');
const { writePsdBuffer } = require('ag-psd');
const { createCanvas, loadImage, registerFont } = require('canvas');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const A = (p) => path.join(ROOT, 'assets', p);
const MAX_MERGE_H = 1200; // merged full-width slices never taller than this
const W = 800; // design width (emails show at 600)

// ---------- fonts ----------
const FONTS = {
  XCB: ['FiraSansExtraCondensed-BlackItalic.ttf', 'FiraSansExtraCondensed-BlackItalic'],
  XCX: ['FiraSansExtraCondensed-ExtraBoldItalic.ttf', 'FiraSansExtraCondensed-ExtraBoldItalic'],
  XCI: ['FiraSansExtraCondensed-BoldItalic.ttf', 'FiraSansExtraCondensed-BoldItalic'],
  XC: ['FiraSansExtraCondensed-Bold.ttf', 'FiraSansExtraCondensed-Bold'],
  L: ['FiraSans-Light.ttf', 'FiraSans-Light'],
  R: ['FiraSans-Regular.ttf', 'FiraSans-Regular'],
  M: ['FiraSans-Medium.ttf', 'FiraSans-Medium'],
  SB: ['FiraSans-SemiBold.ttf', 'FiraSans-SemiBold'],
  B: ['FiraSans-Bold.ttf', 'FiraSans-Bold'],
  XB: ['FiraSans-ExtraBold.ttf', 'FiraSans-ExtraBold'],
};
for (const [k, [file]] of Object.entries(FONTS)) registerFont(A('fonts/' + file), { family: 'PM_' + k });
const cssFont = (f, size) => `${size}px "PM_${f}"`;

// ---------- colors ----------
const C = {
  red: '#D70707', red2: '#B00000', black: '#000000', ink: '#262626', white: '#FFFFFF',
  grey: '#F2F2F2', grey2: '#E6E6E6', mid: '#8A8A8A', dark: '#141414', dark2: '#1E1E1E', gold: '#C9A55C',
};
const hex2rgb = (h) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }; };

const imgCache = {};
async function img(p) { const f = p.startsWith('/') ? p : A(p); if (!imgCache[f]) imgCache[f] = await loadImage(f); return imgCache[f]; }

const price = (v) => v.toFixed(2).replace('.', ',') + '€';

// ---------- text layout ----------
const mctx = createCanvas(10, 10).getContext('2d');
function measure(t, f, size) { mctx.font = cssFont(f, size); return mctx.measureText(t).width; }

function layoutRuns(runs, base, maxWidth) {
  // runs: [{t, f, size, color}] ; returns lines: [[{t,f,size,color,w}]]
  const toks = [];
  for (const r of runs) {
    const st = { f: r.f || base.f, size: r.size || base.size, color: r.color || base.color };
    const parts = r.t.split(/(\n| )/);
    for (const p of parts) if (p !== '') toks.push({ ...st, t: p });
  }
  const lines = [[]]; let w = 0;
  for (const tk of toks) {
    if (tk.t === '\n') { lines.push([]); w = 0; continue; }
    const tw = measure(tk.t, tk.f, tk.size);
    const cur = lines[lines.length - 1];
    if (maxWidth && tk.t !== ' ' && w + tw > maxWidth && cur.some((x) => x.t.trim())) {
      while (cur.length && cur[cur.length - 1].t === ' ') { w -= cur[cur.length - 1].w; cur.pop(); }
      lines.push([]); w = 0;
    }
    const L = lines[lines.length - 1];
    if (tk.t === ' ' && L.length === 0) continue;
    L.push({ ...tk, w: tw }); w += tw;
  }
  for (const L of lines) while (L.length && L[L.length - 1].t === ' ') L.pop();
  // merge consecutive same-style tokens
  return lines.map((L) => {
    const out = [];
    for (const tk of L) {
      const last = out[out.length - 1];
      if (last && last.f === tk.f && last.size === tk.size && last.color === tk.color) { last.t += tk.t; last.w += tk.w; }
      else out.push({ ...tk });
    }
    return out;
  });
}

function makeTextLayer(name, runs, o) {
  // o: {x, y(top), align, maxWidth, f, size, color, leading, upper}
  const base = { f: o.f || 'R', size: o.size || 24, color: o.color || C.ink };
  if (typeof runs === 'string') runs = [{ t: runs }];
  const lines = layoutRuns(runs, base, o.maxWidth);
  const lh = o.leading || Math.round(base.size * 1.18);
  const maxSize = Math.max(...lines.flat().map((s) => s.size), base.size);
  const asc = Math.round(maxSize * 0.82), desc = Math.round(maxSize * 0.28);
  const lineW = lines.map((L) => L.reduce((a, s) => a + s.w, 0));
  const tw = Math.ceil(Math.max(1, ...lineW));
  const pad = Math.ceil(maxSize * 0.25);
  const cw = tw + pad * 2, ch = (lines.length - 1) * lh + asc + desc + pad * 2;
  const cv = createCanvas(cw, ch); const c = cv.getContext('2d');
  c.textBaseline = 'alphabetic';
  lines.forEach((L, i) => {
    let x = pad;
    if (o.align === 'center') x = pad + (tw - lineW[i]) / 2;
    if (o.align === 'right') x = pad + (tw - lineW[i]);
    const by = pad + asc + i * lh;
    for (const s of L) { c.font = cssFont(s.f, s.size); c.fillStyle = s.color; c.fillText(s.t, x, by); x += s.w; }
  });
  let left = o.x - pad;
  if (o.align === 'center') left = o.x - tw / 2 - pad;
  if (o.align === 'right') left = o.x - tw - pad;
  left = Math.round(left); const top = Math.round(o.y - pad);
  // PSD text data
  let text = ''; const styleRuns = [];
  lines.forEach((L, i) => {
    L.forEach((s, j) => {
      let t = s.t; if (j === L.length - 1 && i < lines.length - 1) t += '\n';
      text += t;
      styleRuns.push({ length: t.length, style: { font: { name: FONTS[s.f][1] }, fontSize: s.size, fillColor: hex2rgb(s.color), leading: lh, autoLeading: false } });
    });
  });
  const anchorX = o.align === 'center' ? o.x : o.align === 'right' ? o.x : o.x;
  const layer = {
    name, left, top, canvas: cv,
    text: {
      text, transform: [1, 0, 0, 1, anchorX, o.y + asc],
      style: { font: { name: FONTS[base.f][1] }, fontSize: base.size, fillColor: hex2rgb(base.color), leading: lh, autoLeading: false },
      styleRuns,
      paragraphStyle: { justification: o.align || 'left' },
    },
  };
  return { layer, h: (lines.length - 1) * lh + asc + desc, w: tw, lines: lines.length, bottom: o.y + (lines.length - 1) * lh + asc + desc };
}

// ---------- raster helpers ----------
function rasterLayer(name, x, y, w, h, draw) {
  const cv = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  draw(cv.getContext('2d'), w, h);
  return { name, left: Math.round(x), top: Math.round(y), canvas: cv };
}
function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

// ---------- icons (red line icons) ----------
function drawIcon(c, kind, cx, cy, r, color) {
  c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = Math.max(2.5, r * 0.09); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
  const s = r * 0.5; c.beginPath();
  switch (kind) {
    case 'check': c.moveTo(cx - s * 0.8, cy); c.lineTo(cx - s * 0.15, cy + s * 0.65); c.lineTo(cx + s * 0.9, cy - s * 0.6); c.stroke(); break;
    case 'bolt': c.moveTo(cx + s * 0.15, cy - s); c.lineTo(cx - s * 0.55, cy + s * 0.1); c.lineTo(cx, cy + s * 0.1); c.lineTo(cx - s * 0.15, cy + s); c.lineTo(cx + s * 0.55, cy - s * 0.1); c.lineTo(cx, cy - s * 0.1); c.closePath(); c.stroke(); break;
    case 'drop': c.moveTo(cx, cy - s); c.bezierCurveTo(cx + s * 0.9, cy, cx + s * 0.75, cy + s, cx, cy + s); c.bezierCurveTo(cx - s * 0.75, cy + s, cx - s * 0.9, cy, cx, cy - s); c.stroke(); break;
    case 'leaf': c.moveTo(cx - s * 0.8, cy + s * 0.8); c.bezierCurveTo(cx - s * 0.9, cy - s * 0.6, cx + s * 0.3, cy - s, cx + s * 0.9, cy - s * 0.9); c.bezierCurveTo(cx + s * 0.8, cy + s * 0.3, cx - s * 0.2, cy + s * 0.9, cx - s * 0.8, cy + s * 0.8); c.stroke(); c.beginPath(); c.moveTo(cx - s * 0.8, cy + s * 0.8); c.lineTo(cx + s * 0.3, cy - s * 0.3); c.stroke(); break;
    case 'dumbbell': c.moveTo(cx - s * 0.6, cy); c.lineTo(cx + s * 0.6, cy); c.stroke(); for (const d of [-1, 1]) { c.strokeRect(cx + d * s * 0.6 - (d > 0 ? 0 : s * 0.3), cy - s * 0.55, s * 0.3, s * 1.1); c.strokeRect(cx + d * s * 0.95 - (d > 0 ? 0 : s * 0.15), cy - s * 0.3, s * 0.15, s * 0.6); } break;
    case 'clock': c.arc(cx, cy, s * 0.95, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(cx, cy - s * 0.6); c.lineTo(cx, cy); c.lineTo(cx + s * 0.45, cy + s * 0.25); c.stroke(); break;
    case 'brain': c.arc(cx - s * 0.35, cy - s * 0.15, s * 0.5, Math.PI * 0.6, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(cx + s * 0.35, cy - s * 0.15, s * 0.5, Math.PI * 1.1, Math.PI * 0.4); c.stroke(); c.beginPath(); c.moveTo(cx, cy - s * 0.65); c.lineTo(cx, cy + s * 0.75); c.stroke(); break;
    case 'heart': c.moveTo(cx, cy + s * 0.8); c.bezierCurveTo(cx - s * 1.2, cy - s * 0.1, cx - s * 0.6, cy - s * 1.0, cx, cy - s * 0.35); c.bezierCurveTo(cx + s * 0.6, cy - s * 1.0, cx + s * 1.2, cy - s * 0.1, cx, cy + s * 0.8); c.stroke(); break;
    case 'gift': c.strokeRect(cx - s * 0.8, cy - s * 0.2, s * 1.6, s); c.strokeRect(cx - s * 0.9, cy - s * 0.5, s * 1.8, s * 0.3); c.beginPath(); c.moveTo(cx, cy - s * 0.5); c.lineTo(cx, cy + s * 0.8); c.stroke(); break;
    case 'box': c.strokeRect(cx - s * 0.8, cy - s * 0.6, s * 1.6, s * 1.3); c.beginPath(); c.moveTo(cx - s * 0.8, cy - s * 0.2); c.lineTo(cx + s * 0.8, cy - s * 0.2); c.moveTo(cx, cy - s * 0.6); c.lineTo(cx, cy - s * 0.2); c.stroke(); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? s * 0.4 : s * 0.95; const X = cx + Math.cos(a) * rr, Y = cy + Math.sin(a) * rr; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); c.stroke(); break;
    case 'shaker': c.moveTo(cx - s * 0.5, cy - s * 0.5); c.lineTo(cx - s * 0.4, cy + s * 0.9); c.lineTo(cx + s * 0.4, cy + s * 0.9); c.lineTo(cx + s * 0.5, cy - s * 0.5); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(cx - s * 0.55, cy - s * 0.5); c.lineTo(cx - s * 0.3, cy - s * 0.95); c.lineTo(cx + s * 0.3, cy - s * 0.95); c.lineTo(cx + s * 0.55, cy - s * 0.5); c.stroke(); break;
    case 'sugar': c.strokeRect(cx - s * 0.7, cy - s * 0.4, s * 0.8, s * 0.8); c.strokeRect(cx - s * 0.1, cy - s * 0.1, s * 0.8, s * 0.8); c.beginPath(); c.moveTo(cx - s, cy + s); c.lineTo(cx + s, cy - s); c.stroke(); break;
    default: break;
  }
  c.restore();
}

// ---------- builder ----------
class Newsletter {
  constructor(code, meta) { this.code = code; this.meta = meta; this.sections = []; this.y = 0; this.guides = []; }
  utm(link) {
    if (!link) return '';
    const sep = link.includes('?') ? '&' : '?';
    return `${link}${sep}utm_source=newsletter&utm_medium=email&utm_campaign=${this.meta.utm}`;
  }
  async section(name, opts, fn) {
    // opts: {bg, link, alt, fixed, minH}
    const top = this.y; const layers = []; const slices = [];
    const s = makeCtx(this, top, layers, slices);
    let h = await fn(s);
    if (opts.minH) h = Math.max(h, opts.minH);
    h = Math.round(h);
    if (opts.bg) {
      const bg = opts.bg;
      layers.unshift(rasterLayer('Φόντο', 0, top, W, h, (c) => {
        if (typeof bg === 'string') { c.fillStyle = bg; c.fillRect(0, 0, W, h); }
        else if (bg.grad) { const g = c.createLinearGradient(0, 0, 0, h); bg.grad.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.fillRect(0, 0, W, h); }
        else if (bg.radial) { c.fillStyle = bg.radial[1]; c.fillRect(0, 0, W, h); const g = c.createRadialGradient(W / 2, h * (bg.cy || 0.4), 10, W / 2, h * (bg.cy || 0.4), Math.max(W, h) * 0.6); g.addColorStop(0, bg.radial[0]); g.addColorStop(1, bg.radial[1]); c.fillStyle = g; c.fillRect(0, 0, W, h); }
      }));
    }
    if (!slices.length) slices.push({ x: 0, y: top, w: W, h, link: opts.link ? this.utm(opts.link) : '', alt: opts.alt || '' });
    else { // fill uncovered vertical bands with non-link slices
      const ys = [...new Set([top, ...slices.flatMap((sl) => [sl.y, sl.y + sl.h]), top + h])].sort((a, b) => a - b);
      const extra = [];
      for (let i = 0; i < ys.length - 1; i++) {
        const y0 = ys[i], y1 = ys[i + 1]; if (y1 - y0 < 1) continue;
        const covered = slices.some((sl) => sl.y <= y0 && sl.y + sl.h >= y1);
        if (!covered) extra.push({ x: 0, y: y0, w: W, h: y1 - y0, link: opts.link ? this.utm(opts.link) : '', alt: opts.alt || '' });
      }
      slices.push(...extra);
    }
    this.sections.push({ name, top, h, layers, slices, fixed: !!opts.fixed });
    this.guides.push(top, top + h);
    this.y = top + h;
    return { top, h };
  }
  async build(outDir) {
    const H = this.y;
    const comp = createCanvas(W, H); const cc = comp.getContext('2d');
    cc.fillStyle = '#FFFFFF'; cc.fillRect(0, 0, W, H);
    const drawTree = (L) => { for (const l of L) { if (l.children) drawTree(l.children); else if (l.canvas && !l.hidden) { cc.globalAlpha = l.opacity ?? 1; cc.drawImage(l.canvas, l.left, l.top); cc.globalAlpha = 1; } } };
    const groups = this.sections.map((s, i) => ({
      name: `${String(i + 1).padStart(2, '0')} ${s.name}`, opened: false, children: s.layers,
    }));
    groups.forEach((g) => drawTree(g.children));
    // PSD children: bottom first -> reverse so section 01 is on top of the panel (order does not matter visually, sections don't overlap)
    const bgLayer = rasterLayer('Λευκό φόντο', 0, 0, W, H, (c) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); });
    const psd = {
      width: W, height: H,
      children: [bgLayer, ...groups.slice().reverse()],
      canvas: comp,
      imageResources: { gridAndGuidesInformation: { guides: [...new Set(this.guides)].map((g) => ({ location: g, direction: 'horizontal' })).concat([{ location: 400, direction: 'vertical' }]) }, resolutionInfo: { horizontalResolution: 72, horizontalResolutionUnit: 'PPI', widthUnit: 'Inches', verticalResolution: 72, verticalResolutionUnit: 'PPI', heightUnit: 'Inches' } },
    };
    fs.mkdirSync(outDir, { recursive: true });
    const base = path.join(outDir, this.code);
    fs.writeFileSync(base + '.psd', writePsdBuffer(psd));
    fs.writeFileSync(base + '_preview.jpg', comp.toBuffer('image/jpeg', { quality: 0.85 }));
    // slices: merge contiguous full-width slices with the same link, export lossless PNG + manifest
    let all = [];
    this.sections.forEach((s, si) => {
      for (const x of s.slices) all.push({ ...x, section: `${String(si + 1).padStart(2, '0')} ${s.name}`, fixed: s.fixed });
    });
    all.sort((a, b) => a.y - b.y || a.x - b.x);
    const merged = [];
    for (const x of all) {
      const p = merged[merged.length - 1];
      const full = (q) => q.x === 0 && q.w === W;
      if (p && full(p) && full(x) && p.y + p.h === x.y && p.link === x.link && p.fixed === x.fixed && p.h + x.h <= MAX_MERGE_H) {
        p.h += x.h;
        if (x.alt && !p.alt.split(' · ').includes(x.alt)) p.alt = p.alt ? p.alt + ' · ' + x.alt : x.alt;
        if (!p.section.includes(x.section)) p.section += ' + ' + x.section;
      } else merged.push({ ...x });
    }
    // fold thin link-less full-width gaps (spacing between blocks) into the slice above, so no 10px slices
    for (let i = merged.length - 1; i > 0; i--) {
      const x = merged[i], p = merged[i - 1];
      const full = (q) => q.x === 0 && q.w === W;
      if (full(x) && !x.link && x.h < 40 && x.fixed === p.fixed) {
        // slice above may be one cell of a row: grow every cell of that row
        const row = merged.filter((q) => q.y + q.h === x.y && q.fixed === x.fixed);
        if (row.length && row.every((q) => q.y === row[0].y && q.h === row[0].h)) { row.forEach((q) => { q.h += x.h; }); merged.splice(i, 1); }
      }
    }
    const sdir = base + '_raw'; fs.rmSync(sdir, { recursive: true, force: true }); fs.mkdirSync(sdir, { recursive: true });
    let k = 0; let u = 0;
    for (const x of merged) {
      k++;
      if (!x.fixed) u++;
      const fn = x.fixed ? `fixed_${String(k).padStart(2, '0')}.png` : `${this.code}_${String(u).padStart(2, '0')}.png`;
      const cv = createCanvas(x.w, x.h); cv.getContext('2d').drawImage(comp, x.x, x.y, x.w, x.h, 0, 0, x.w, x.h);
      fs.writeFileSync(path.join(sdir, fn), cv.toBuffer('image/png'));
      x.file = fn;
    }
    fs.writeFileSync(path.join(sdir, 'manifest.json'), JSON.stringify({ code: this.code, width: W, height: H, meta: this.meta, slices: merged.map(({ file, section, x, y, w, h, link, alt, fixed }) => ({ file, section, x, y, w, h, link, alt, fixed })) }, null, 1));
    return { H, slices: k, upload_slices: u };
  }
}

function makeCtx(nl, top, layers, slices) {
  const s = {
    top, W, C,
    add(l) { layers.push(l); return l; },
    group(name, children) { const g = { name, opened: false, children }; layers.push(g); return g; },
    rect(name, x, y, w, h, color, o = {}) {
      return s.add(rasterLayer(name, x - (o.skew ? Math.abs(o.skew) : 0), top + y, w + (o.skew ? Math.abs(o.skew) * 2 : 0), h, (c) => {
        c.fillStyle = color;
        if (o.skew) { const k = o.skew, ox = Math.abs(k); c.beginPath(); c.moveTo(ox + k, 0); c.lineTo(ox + w + k, 0); c.lineTo(ox + w - k, h); c.lineTo(ox - k, h); c.closePath(); c.fill(); }
        else if (o.radius) { roundRect(c, 0, 0, w, h, o.radius); c.fill(); if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 2; roundRect(c, 1, 1, w - 2, h - 2, o.radius); c.stroke(); } }
        else { c.fillRect(0, 0, w, h); }
      }));
    },
    poly(name, pts, color, o = {}) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys));
      return s.add({ ...rasterLayer(name, x0, top + y0, Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1, (c) => {
        c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x - x0, y - y0) : c.moveTo(x - x0, y - y0))); c.closePath(); c.fillStyle = color; c.fill();
      }), opacity: o.opacity ?? 1 });
    },
    async img(name, p, x, y, o = {}) {
      const im = await img(p);
      let w = o.w, h = o.h;
      if (w && !h) h = im.height * (w / im.width);
      if (h && !w) w = im.width * (h / im.height);
      if (o.box) { const r = Math.min(o.box[0] / im.width, o.box[1] / im.height); w = im.width * r; h = im.height * r; x = x + (o.box[0] - w) / 2; y = y + (o.box[1] - h) / (o.valign === 'top' ? 1e9 : o.valign === 'bottom' ? 1 : 2); }
      w = w || im.width; h = h || im.height;
      if (o.shadow) s.add({ ...rasterLayer(name + ' σκιά', x - w * 0.1, top + y + h - h * 0.06, w * 1.2, h * 0.12, (c, cw, ch) => { const g = c.createRadialGradient(cw / 2, ch / 2, 2, cw / 2, ch / 2, cw / 2); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.scale(1, ch / cw); c.fillStyle = g; c.fillRect(0, 0, cw, cw); c.restore(); }), opacity: 1 });
      s.add(rasterLayer(name, x, top + y, w, h, (c) => c.drawImage(im, 0, 0, w, h)));
      return { x, y, w, h, bottom: y + h };
    },
    text(name, runs, o) { const r = makeTextLayer(name, runs, { ...o, y: top + o.y }); layers.push(r.layer); return { ...r, bottom: r.bottom - top }; },
    glowText(name, runs, o) {
      const r = makeTextLayer(name, runs, { ...o, y: top + o.y });
      const g = r.layer; const pad = 40;
      const glow = rasterLayer(name + ' glow', g.left - pad, g.top - pad, g.canvas.width + pad * 2, g.canvas.height + pad * 2, (c) => { c.shadowColor = o.glow || 'rgba(255,0,0,0.9)'; c.shadowBlur = o.blur || 30; c.drawImage(g.canvas, pad, pad); });
      glow.opacity = 0.75; layers.push(glow); layers.push(g); return { ...r, bottom: r.bottom - top };
    },
    icon(name, kind, cx, cy, r, color = C.red) { return s.add(rasterLayer(name, cx - r - 4, top + cy - r - 4, r * 2 + 8, r * 2 + 8, (c) => drawIcon(c, kind, r + 4, r + 4, r, color))); },
    button(label, cx, y, o = {}) {
      const f = o.f || 'XCB', size = o.size || 30;
      const tw = measure(label, f, size);
      const w = o.w || Math.round(tw + (o.padX || 56)), h = o.h || Math.round(size * 2);
      const children = [];
      const bx = cx - w / 2;
      children.push(rasterLayer('Κουμπί φόντο', bx - (o.skew || 0), top + y, w + 2 * (o.skew || 0), h, (c) => {
        c.fillStyle = o.color || C.red;
        if (o.skew) { const k = o.skew; c.beginPath(); c.moveTo(2 * k, 0); c.lineTo(w + 2 * k, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill(); }
        else { roundRect(c, 0, 0, w, h, o.radius ?? 8); c.fill(); }
      }));
      const t = makeTextLayer('Κουμπί κείμενο', label, { x: cx + (o.skew || 0) * 0, y: top + y + h / 2 - 0.47 * size, align: 'center', f, size, color: o.textColor || C.white });
      children.push(t.layer);
      layers.push({ name: 'Κουμπί: ' + label, opened: false, children });
      return { x: bx, y, w, h, bottom: y + h };
    },
    slice(x, y, w, h, link, alt) { slices.push({ x, y: top + y, w, h, link: nl.utm(link), alt }); },
  };
  return s;
}

module.exports = { Newsletter, C, W, price, measure, img, A, ROOT };
