#!/usr/bin/env node
// Render one ProteinMax newsletter from a JSON spec.
// Usage: node render.js <spec.json> <products.json> <outDir> [--assets <workspace assets dir>]
// Writes <outDir>/<CODE>.psd, <CODE>_preview.jpg, <CODE>_raw/ (PNG slices + manifest.json).
const fs = require('fs');
const path = require('path');
const { Newsletter, C, price } = require('./lib');
const K = require('./components');

const [specPath, productsPath, outDir] = process.argv.slice(2);
if (!specPath || !productsPath || !outDir) {
  console.error('Usage: node render.js <spec.json> <products.json> <outDir>');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const products = JSON.parse(fs.readFileSync(productsPath, 'utf8'));
K.setProducts(products);
const WS = path.dirname(path.resolve(specPath)); // workspace: relative file paths in the spec resolve here

// ---------- helpers ----------
const P = (id) => {
  const p = products[id];
  if (!p) throw new Error(`Προϊόν ${id} δεν υπάρχει στο products.json`);
  return p;
};
const eff = (id) => { const p = P(id); return p.sale ?? p.price; };

// {{price:ID}} -> effective price, {{old:ID}} -> list price, {{save:ID|ID,ID}} -> saving vs separate purchase
function fill(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{\{(price|old|save):([^}]+)\}\}/g, (_, kind, arg) => {
    if (kind === 'price') return price(eff(arg.trim()));
    if (kind === 'old') return price(P(arg.trim()).price);
    const [bundle, parts] = arg.split('|');
    return price(saving(bundle.trim(), parts.split(',').map((x) => x.trim())));
  });
}
function saving(bundleId, partIds) {
  const v = partIds.reduce((a, id) => a + eff(id), 0) - eff(bundleId);
  if (v <= 0) throw new Error(`Το πακέτο ${bundleId} δεν βγαίνει φθηνότερο από τα ${partIds.join('+')} (διαφορά ${v.toFixed(2)}€). Βγάλε το "κερδίζεις".`);
  return Math.round(v * 100) / 100;
}
// "κείμενο **έμφαση** κείμενο" -> runs; έμφαση = SemiBold κόκκινο
function runs(str, o = {}) {
  str = fill(str);
  const out = [];
  str.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith('**')) out.push({ t: part.slice(2, -2), f: o.emF || 'SB', color: o.emColor || C.red });
    else out.push({ t: part });
  });
  return out;
}
// link forms: absolute URL, "/path/" on the site, "product:ID", "products:ID,ID" (site search with exactly these)
function link(l) {
  if (!l) return '';
  if (l.startsWith('http')) return l;
  if (l.startsWith('/')) return K.SITE + l;
  if (l.startsWith('product:')) return P(l.slice(8).trim()).link;
  if (l.startsWith('products:')) {
    const pids = l.slice(9).split(',').map((id) => { const p = P(id.trim()); if (!p.pid) throw new Error(`Προϊόν ${id}: λείπει το pid του site`); return p.pid; });
    return K.search([...new Set(pids)]);
  }
  throw new Error('Άγνωστη μορφή link: ' + l);
}
const file = (f) => (path.isAbsolute(f) ? f : path.join(WS, f));
const bg = (b, dflt) => (b === 'dark' ? C.black : b === 'grey' ? '#F2F2F2' : b === 'white' || !b ? dflt || C.white : b);
const isDark = (b) => b === 'dark' || b === C.black;
function card(it, dflt = {}) {
  const o = typeof it === 'string' ? { id: it } : it;
  const over = {};
  for (const k of ['short', 'sub', 'tag', 'kicker', 'body', 'brandLabel']) if (o[k]) over[k] = fill(o[k]);
  if (o.bullets) over.bullets = o.bullets.map(fill);
  if (o.save_vs) over[o.save_as || 'tag'] = `ΚΕΡΔΙΖΕΙΣ ${price(saving(o.id, o.save_vs))}*`;
  if (o.image) over.img = file(o.image);
  if (o.link) over.link = link(o.link);
  if (o.alt) over.alt = fill(o.alt);
  return K.cardData(o.id, { ...dflt, ...over });
}

// ---------- blocks ----------
const BLOCKS = {
  async banner(nl, b) {
    await K.bannerHero(nl, b.name || 'Banner', file(b.file), link(b.link), fill(b.alt || ''));
  },

  async hero_product(nl, b) {
    const dark = isDark(b.bg);
    await nl.section(b.name || 'Hero', { bg: dark ? C.black : { grad: [[0, '#FFFFFF'], [1, '#ECECEC']] }, link: link(b.link), alt: fill(b.alt || '') }, async (s) => {
      const h = b.height || 1100; const ink = dark ? C.white : C.black;
      if (dark) K.heroDecorDark(s, h); else K.heroDecorLight(s, h);
      if (b.kicker) s.text('Kicker', fill(b.kicker), { x: 60, y: 60, f: 'XCB', size: 30, color: dark ? C.white : C.ink });
      s.text('Τίτλος 1', fill(b.title1), { x: 56, y: 100, f: 'XCB', size: b.title1_size || 150, color: ink });
      if (b.title2) s.text('Τίτλος 2', fill(b.title2), { x: 60, y: 250, f: 'XCB', size: b.title2_size || 104, color: C.red });
      if (b.subtitle) s.text('Υπότιτλος', runs(b.subtitle, { emF: 'B', emColor: ink }), { x: 62, y: 380, f: 'L', size: 30, color: dark ? C.white : C.ink, leading: 38, maxWidth: 680 });
      const imgs = (b.images || []).map((id) => (P(id).cutout));
      if (imgs[1]) await s.img('Προϊόν (πίσω)', imgs[1], 300, 470, { h: 400, shadow: true });
      if (imgs[0]) await s.img('Προϊόν (μπροστά)', imgs[0], 90, 510, { h: 430, shadow: true });
      if (b.badge) { s.rect('Ετικέτα', 70, 520, 120, 64, C.black, { skew: 10 }); s.text('Ετικέτα κείμενο', fill(b.badge), { x: 130, y: 530, align: 'center', f: 'XCB', size: 40, color: C.white }); }
      if (b.price_id || b.price_text) {
        const by = K.priceBurst(s, 480, 760, { label: fill(b.price_label || ''), now: b.price_text ? fill(b.price_text) : price(eff(b.price_id)) });
        if (b.price_note) s.text('Σημείωση τιμής', fill(b.price_note), { x: 480, y: by + 10, f: 'XCI', size: 20, color: dark ? C.white : C.ink });
      }
      if (b.cta) s.button(fill(b.cta), 400, h - 105, { w: 520, h: 72, size: 36, skew: 14 });
      return h;
    });
  },

  async hero_text(nl, b) {
    const dark = isDark(b.bg);
    await nl.section(b.name || 'Hero', { bg: dark ? C.black : C.white, link: link(b.link), alt: fill(b.alt || '') }, async (s) => {
      let y = 60;
      if (b.kicker) { s.text('Kicker', fill(b.kicker), { x: 400, y, align: 'center', f: 'XCB', size: 30, color: C.red }); y += 50; }
      const t1 = s.text('Τίτλος 1', fill(b.title1), { x: 400, y, align: 'center', f: 'XCB', size: b.title_size || 84, color: dark ? C.white : C.black, maxWidth: 720, leading: Math.round((b.title_size || 84) * 1.02) }); y = t1.bottom + 6;
      if (b.title2) { const t2 = s.text('Τίτλος 2', fill(b.title2), { x: 400, y, align: 'center', f: 'XCB', size: b.title_size || 84, color: C.red, maxWidth: 720 }); y = t2.bottom; }
      if (b.text) y = K.para(s, runs(b.text), y + 30, { color: dark ? C.white : C.ink });
      if (b.cta) { const r = s.button(fill(b.cta), 400, y + 40, { w: 520, h: 72, size: 36, skew: 14 }); y = r.bottom; }
      return y + 50;
    });
  },

  async intro(nl, b) {
    const dark = isDark(b.bg);
    await nl.section(b.name || 'Εισαγωγή', { bg: bg(b.bg), link: link(b.link), alt: fill(b.alt || '') }, async (s) => {
      let y = 40;
      if (b.title) { const t = s.text('Τίτλος', fill(b.title), { x: 400, y, align: 'center', f: 'XCB', size: 58, color: dark ? C.white : C.black, maxWidth: 720 }); y = t.bottom + 4; }
      if (b.title2) { const t = s.text('Τίτλος 2', fill(b.title2), { x: 400, y, align: 'center', f: 'XCB', size: 58, color: C.red, maxWidth: 720 }); y = t.bottom; }
      if (b.text) y = K.para(s, runs(b.text), b.title ? y + 30 : y, { color: dark ? C.white : C.ink });
      if (b.title_bar) y = K.titleBar(s, fill(b.title_bar), y + 40);
      return y + 30;
    });
  },

  async title_bar(nl, b) {
    await nl.section(b.name || 'Τίτλος ' + b.label, { bg: bg(b.bg), link: link(b.link), alt: fill(b.alt || b.label) }, async (s) => K.titleBar(s, fill(b.label), 20) + 30);
  },

  async wide_card(nl, b) {
    await nl.section(b.name || 'Κάρτα ' + b.id, { bg: bg(b.bg) }, async (s) => {
      const d = card(b);
      const y = await K.wideCard(s, d, 10, { h: b.height || 400, btn: b.btn ? fill(b.btn) : undefined, dark: isDark(b.bg), accent: b.accent });
      return y + 20;
    });
  },

  async grid(nl, b) {
    await nl.section(b.name || 'Πλέγμα προϊόντων', { bg: bg(b.bg) }, async (s) => (await K.grid(s, b.items.map((it) => card(it)), 10, { dark: isDark(b.bg), h: b.card_height || 560, btn: b.btn ? fill(b.btn) : undefined })) + 10);
  },

  async cat_bars(nl, b) {
    await nl.section(b.name || 'Κατηγορίες', { bg: bg(b.bg, C.black) }, async (s) => (await K.catBars(s, b.cats.map((c) => ({ label: fill(c.label), link: link(c.link), img: c.img_id ? P(c.img_id).cutout : undefined })), 20)) + 20);
  },

  async features(nl, b) {
    await nl.section(b.name || 'Χαρακτηριστικά', { bg: bg(b.bg), link: link(b.link), alt: fill(b.alt || '') }, async (s) => K.features2x2(s, b.items.map((i) => ({ ...i, big: fill(i.big), small: fill(i.small || '') })), 20, { color: isDark(b.bg) ? C.white : C.ink }) + 20);
  },

  async tip(nl, b) {
    await nl.section(b.name || 'Tip', { bg: C.white, link: link(b.link), alt: fill(b.alt || '') }, async (s) => K.tip(s, fill(b.label || 'Proteinmax Tip:'), fill(b.text), 0));
  },

  async cta(nl, b) {
    const dark = isDark(b.bg);
    await nl.section(b.name || 'CTA', { bg: bg(b.bg), link: link(b.link), alt: fill(b.alt || `${b.line1} ${b.line2 || ''}`.trim()) }, async (s) => {
      let y = 10;
      if (b.note) y = K.para(s, fill(b.note), y, { size: 16, f: 'R', color: dark ? '#9A9A9A' : '#6A6A6A', maxWidth: 680 }) + 20;
      y = K.ctaBar(s, fill(b.line1), fill(b.line2 || 'ΣΤΟ PROTEINMAX.GR'), y + 10, { icon: b.icon || 'box' });
      return y + 30;
    });
  },

  async note(nl, b) {
    const dark = isDark(b.bg);
    await nl.section(b.name || 'Σημείωση', { bg: bg(b.bg), link: link(b.link), alt: fill(b.alt || '') }, async (s) => K.para(s, fill(b.text), 10, { size: 16, f: 'R', color: dark ? '#9A9A9A' : '#6A6A6A', maxWidth: 680 }) + 20);
  },
};

(async () => {
  for (const k of ['code', 'utm', 'subject', 'preheader', 'blocks']) if (!spec[k]) throw new Error(`Λείπει το "${k}" από το spec`);
  if (/chatgpt/i.test(spec.utm)) throw new Error('Το utm_campaign δεν πρέπει να έχει chatgpt');
  const nl = new Newsletter(spec.code, { title: spec.title || spec.code, utm: spec.utm, subject: fill(spec.subject), preheader: fill(spec.preheader), note: fill(spec.note || '') });
  await K.header(nl);
  for (const b of spec.blocks) {
    const fn = BLOCKS[b.type];
    if (!fn) throw new Error(`Άγνωστο block "${b.type}". Διαθέσιμα: ${Object.keys(BLOCKS).join(', ')}`);
    await fn(nl, b);
  }
  await K.footer(nl);
  const r = await nl.build(outDir);
  console.log(JSON.stringify({ code: spec.code, height: r.H, slices_total: r.slices, slices_to_upload: r.upload_slices }));
})().catch((e) => { console.error('ΣΦΑΛΜΑ:', e.message); process.exit(1); });
