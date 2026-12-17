// Shared Proteinmax newsletter components (800px design width)
const { C, W, price, measure } = require('./lib');
// Product data comes from products.json (built by fetch_data.py), loaded by render.js via setProducts().
const P = {};
function setProducts(obj) { for (const k of Object.keys(P)) delete P[k]; Object.assign(P, obj); }

const SITE = 'https://www.proteinmax.gr';
const search = (pids) => `${SITE}/index.php?dispatch=products.search&search_performed=Y&pid=${pids.join(',')}`;

// ----- fixed header (exists in Omnisend already) -----
async function header(nl) {
  await nl.section('Header + μενού (ΣΤΑΘΕΡΟ, υπάρχει ήδη στο Omnisend)', { fixed: true, link: SITE + '/', alt: 'Proteinmax: Δωρεάν μεταφορικά για όλη την Ελλάδα.' }, async (s) => {
    await s.img('Header (δωρεάν μεταφορικά + λογότυπο)', 'fixed/header.img', 0, 0, { w: 800, h: 157 });
    const nav = [['nav_proteines', 'Πρωτεΐνες', '/proteini/'], ['nav_kreatines', 'Κρεατίνες', '/kreatini/'], ['nav_paketa', 'Πακέτα', '/paketa-el/'], ['nav_prosfores', 'Προσφορές', '/prosfores-el/']];
    for (let i = 0; i < 4; i++) { await s.img('Μενού ' + nav[i][1], `fixed/${nav[i][0]}.img`, i * 200, 157, { w: 200, h: 56 }); }
    s.slice(0, 0, 800, 157, SITE + '/', 'Proteinmax: Δωρεάν μεταφορικά για όλη την Ελλάδα.');
    for (let i = 0; i < 4; i++) s.slice(i * 200, 157, 200, 56, SITE + nav[i][2], nav[i][1]);
    return 213;
  });
}

// ----- footer (logo + badges are images in Omnisend; socials/legal are native) -----
async function footer(nl) {
  await nl.section('Footer (ΣΤΑΘΕΡΟ, υπάρχει ήδη στο Omnisend)', { fixed: true, bg: C.white }, async (s) => {
    await s.img('Λογότυπο PM', 'fixed/logo.img', 280, 30, { w: 240 });
    s.slice(0, 0, 800, 190, SITE + '/', 'Proteinmax');
    const b = ['badge_no1', 'badge_98', 'badge_shipping'];
    for (let i = 0; i < 3; i++) await s.img('Σήμα ' + (i + 1), `fixed/${b[i]}.img`, 10 + i * 260, 196, { w: 260, h: 80 });
    s.slice(0, 190, 800, 96, '', 'Το Νο.1 eshop συμπληρωμάτων · 98% των πελατών θα αγόραζε ξανά · Δωρεάν μεταφορικά');
    s.rect('Γραμμή', 40, 300, 720, 2, C.ink);
    s.text('Ακολουθήστε μας (native)', 'Ακολουθήστε μας!', { x: 400, y: 322, align: 'center', f: 'B', size: 24, color: C.ink });
    for (let i = 0; i < 3; i++) s.rect('Social ' + ['Facebook', 'Instagram', 'YouTube'][i], 340 + i * 44 + 4, 364, 36, 36, C.ink);
    s.text('Στοιχεία (native)', '©Proteinmax.gr\nΜε επιφύλαξη κάθε νόμιμου δικαιώματος.\n\nwww.proteinmax.gr\nΤηλέφωνο: 2311 243 884\nE-mail: info@proteinmax.gr', { x: 400, y: 420, align: 'center', f: 'R', size: 15, color: C.ink, leading: 21 });
    s.text('Unsubscribe (native)', 'Αλλαγή προτιμήσεων | Όροι χρήσης\nΜπορείτε οποιαδήποτε στιγμή να ξεγραφτείτε κάνοντας click στο Απεγγραφή.', { x: 400, y: 560, align: 'center', f: 'R', size: 13, color: C.ink, leading: 19, maxWidth: 600 });
    s.slice(0, 286, 800, 330, '', '[native Omnisend: social, στοιχεία, απεγγραφή]');
    return 616;
  });
}

// ----- red slanted section title -----
function titleBar(s, label, y, o = {}) {
  const size = o.size || 34; const tw = measure(label, 'XCB', size) + 70;
  s.rect('Τίτλος φόντο', 400 - tw / 2, y, tw, size * 1.7, o.color || C.red, { skew: 14 });
  s.text('Τίτλος: ' + label, label, { x: 400, y: y + size * 0.85 - 0.47 * size, align: 'center', f: 'XCB', size, color: o.textColor || C.white });
  return y + size * 1.7;
}

// ----- full width CTA bar (red slanted, "ΑΝΑΚΑΛΥΨΕ ... ΣΤΟ PROTEINMAX.GR") -----
function ctaBar(s, line1, line2, y, o = {}) {
  s.rect('CTA μπάρα', 40, y, 720, 96, o.color || C.red, { skew: 18 });
  s.icon('Εικονίδιο', o.icon || 'box', 110, y + 48, 26, C.white);
  s.text('CTA κείμενο 1', line1, { x: 160, y: y + 18, f: 'XCB', size: 30, color: C.white });
  s.text('CTA κείμενο 2', line2, { x: 160, y: y + 54, f: 'XCB', size: 24, color: o.sub || C.white });
  return y + 96;
}

// ----- paragraph -----
function para(s, runs, y, o = {}) {
  const t = s.text(o.name || 'Κείμενο', runs, { x: o.x ?? 400, y, align: o.align || 'center', maxWidth: o.maxWidth || 660, f: o.f || 'L', size: o.size || 24, color: o.color || C.ink, leading: o.leading || Math.round((o.size || 24) * 1.4) });
  return t.bottom;
}

// ----- product card in a 400px column -----
// alt text: the card's own alt, else product name + card title when they differ (e.g. the flavour) + price
function altOf(d) {
  if (d.alt) return d.alt;
  const t = d.short && !d.name.toLowerCase().includes(String(d.short).toLowerCase()) ? `${d.name}, ${d.short}` : d.name;
  return d.price != null ? `${t}, ${d.price.toFixed(2).replace('.', ',')}€` : t;
}
function cardData(id, over = {}) {
  const p = P[id];
  if (!p) throw new Error(`Προϊόν ${id} δεν υπάρχει στο products.json`);
  if (!p.cutout) throw new Error(`Προϊόν ${id}: λείπει η εικόνα (τρέξε prepare_images.py)`);
  return { id, name: p.name, brand: p.brand, price: p.sale ?? p.price, old: p.sale ? p.price : null, link: p.link, img: p.cutout, ...over };
}

async function productCard(s, d, col, y, o = {}) {
  const dark = !!o.dark; const x = col * 400 + 20; const w = 360; const H = o.h || 560;
  s.rect('Κάρτα φόντο', x, y, w, H, d.cardBg || o.cardBg || (dark ? '#1B1B1B' : '#F4F4F4'), { radius: 16, stroke: d.cardBg === '#FFFFFF' || o.cardBg === '#FFFFFF' ? '#E2E2E2' : null });
  const im = await s.img('Προϊόν: ' + d.name, d.imgOrig || d.img, x + 40, y + 28, { box: [280, 250] });
  if (d.old) { s.rect('Badge έκπτωσης', x + 22, y + 22, 96, 44, C.red, { skew: 8 }); s.text('Badge κείμενο', '-' + Math.round((1 - d.price / d.old) * 100) + '%', { x: x + 70, y: y + 30, align: 'center', f: 'XCB', size: 30, color: C.white }); }
  if (d.tag) { const tw = measure(d.tag, 'XCB', 22) + 30; const tx0 = d.old ? x + w - tw - 18 : x + 22; s.rect('Ετικέτα', tx0, y + 24, tw, 38, C.black, { skew: 8 }); s.text('Ετικέτα κείμενο', d.tag, { x: tx0 + tw / 2, y: y + 31, align: 'center', f: 'XCB', size: 22, color: C.white }); }
  let yy = y + 292;
  s.text('Brand', (d.brandLabel || d.brand).toUpperCase(), { x: x + w / 2, y: yy, align: 'center', f: 'SB', size: 17, color: dark ? '#9A9A9A' : C.mid });
  yy += 28;
  const n = s.text('Όνομα', d.short || d.name, { x: x + w / 2, y: yy, align: 'center', maxWidth: 310, f: 'B', size: 22, color: dark ? C.white : C.ink, leading: 27 });
  yy = y + 412;
  if (d.sub) s.text('Υπότιτλος', d.sub, { x: x + w / 2, y: yy - 8, align: 'center', maxWidth: 320, f: 'R', size: 17, color: dark ? '#BBBBBB' : '#555555', leading: 21 });
  const py = y + H - 140;
  const ps = price(d.price); const pw = measure(ps, 'XCB', 46);
  const os = d.old ? price(d.old) : ''; const ow = d.old ? measure(os, 'R', 24) + 14 : 0;
  const px = x + w / 2 - (pw + ow) / 2;
  s.text('Τιμή', ps, { x: px, y: py, f: 'XCB', size: 46, color: dark ? C.white : C.red });
  if (d.old) { s.text('Παλιά τιμή', os, { x: px + pw + 14, y: py + 16, f: 'R', size: 24, color: dark ? '#9A9A9A' : C.mid }); s.rect('Διαγραφή', px + pw + 12, py + 31, ow - 10, 2.5, C.red); }
  s.button(o.btn || 'ΑΓΟΡΑ', x + w / 2, y + H - 76, { w: 200, h: 54, size: 26, radius: 8 });
  s.slice(col * 400, y - (o.padTop ?? 10), 400, H + (o.padTop ?? 10) + (o.padBottom ?? 10), d.link, altOf(d));
  return y + H;
}

async function grid(s, items, y, o = {}) {
  const H = o.h || 560; let yy = y;
  for (let i = 0; i < items.length; i += 2) {
    await productCard(s, items[i], 0, yy, { ...o, h: H });
    if (items[i + 1]) await productCard(s, items[i + 1], 1, yy, { ...o, h: H });
    else s.slice(400, yy - 10, 400, H + 20, '', '');
    yy += H + 20;
  }
  return yy;
}

// ----- wide card (full width) -----
async function wideCard(s, d, y, o = {}) {
  const dark = !!o.dark; const H = o.h || 380; const bg = o.bg || (dark ? '#1B1B1B' : '#F4F4F4');
  s.rect('Κάρτα φόντο', 30, y, 740, H, bg, { radius: 18 });
  if (o.accent) s.rect('Χρώμα σειράς', 30, y, 14, H, o.accent, { radius: 0 });
  await s.img('Προϊόν: ' + d.name, d.imgOrig || d.img, 60, y + 25, { box: [270, H - 50] });
  const tx = 360; let yy = y + 34; const col = dark ? C.white : C.ink;
  if (d.kicker) { s.text('Kicker', d.kicker, { x: tx, y: yy, f: 'XCB', size: 22, color: o.accent || C.red }); yy += 32; }
  const t = s.text('Τίτλος', d.short || d.name, { x: tx, y: yy, maxWidth: 380, f: 'XCB', size: o.titleSize || 36, color: col, leading: Math.round((o.titleSize || 36) * 1.05) }); yy = t.bottom + 12;
  if (d.bullets) for (const b of d.bullets) { s.icon('Check', 'check', tx + 12, yy + 13, 11, o.accent || C.red); const bt = s.text('Bullet', b, { x: tx + 34, y: yy, maxWidth: 350, f: 'R', size: 20, color: col, leading: 25 }); yy = bt.bottom + 8; }
  if (d.body) { const bt = s.text('Κείμενο', d.body, { x: tx, y: yy, maxWidth: 380, f: 'L', size: 20, color: col, leading: 27 }); yy = bt.bottom + 10; }
  const py = y + H - 128;
  const ps = price(d.price); const pw = measure(ps, 'XCB', 44);
  s.text('Τιμή', ps, { x: tx, y: py, f: 'XCB', size: 44, color: dark ? C.white : (o.accent || C.red) });
  if (d.old) { const os = price(d.old); const ow = measure(os, 'R', 22); s.text('Παλιά τιμή', os, { x: tx + pw + 14, y: py + 16, f: 'R', size: 22, color: C.mid }); s.rect('Διαγραφή', tx + pw + 12, py + 29, ow + 4, 2.5, C.red); }
  if (d.save) { const sx = tx + pw + (d.old ? measure(price(d.old), 'R', 22) + 40 : 20); const sw = measure(d.save, 'XCB', 20) + 26; s.rect('Κέρδος φόντο', sx, py + 6, sw, 34, C.black, { skew: 7 }); s.text('Κέρδος', d.save, { x: sx + sw / 2, y: py + 12, align: 'center', f: 'XCB', size: 20, color: C.white }); }
  const bw = measure(o.btn || 'ΔΕΣ ΤΟ ΠΡΟΪΟΝ →', 'XCB', 24) + 50;
  s.button(o.btn || 'ΔΕΣ ΤΟ ΠΡΟΪΟΝ →', tx + bw / 2, y + H - 70, { w: bw, h: 50, size: 24, radius: 8, color: o.btnColor || C.red });
  s.slice(0, y - 10, 800, H + 20, d.link, altOf(d));
  return y + H;
}

// ----- 2x2 features (like the 20/11 hero) -----
function features2x2(s, items, y, o = {}) {
  // items: [{icon, big, small}]
  const cellH = o.cellH || 150; const col = o.color || C.ink;
  items.forEach((it, i) => {
    const cx = (i % 2) * 400, cy = y + Math.floor(i / 2) * cellH;
    s.icon('Εικονίδιο ' + (i + 1), it.icon, cx + 80, cy + cellH / 2, 48, o.iconColor || C.red);
    s.text('Feature ' + (i + 1) + ' μεγάλο', it.big, { x: cx + 150, y: cy + cellH / 2 - (it.small ? 46 : 24), f: 'XCB', size: it.bigSize || 46, color: o.bigColor || C.red });
    if (it.small) s.text('Feature ' + (i + 1) + ' μικρό', it.small, { x: cx + 150, y: cy + cellH / 2 + 6, f: 'XCB', size: 24, color: col, leading: 26, maxWidth: 230 });
  });
  s.rect('Διαχωριστικό κάθετο', 399, y + 20, 2, cellH * Math.ceil(items.length / 2) - 40, o.line || '#DDDDDD');
  if (items.length > 2) s.rect('Διαχωριστικό οριζόντιο', 40, y + cellH, 720, 2, o.line || '#DDDDDD');
  return y + cellH * Math.ceil(items.length / 2);
}

// ----- tip box -----
function tip(s, label, text, y) {
  // grey full width box with bulb (star) icon
  const lines = Math.ceil((measure(label + ' ' + text, 'R', 19)) / 600) + 1;
  const h = Math.max(96, lines * 26 + 40);
  s.rect('Tip φόντο', 0, y, 800, h, '#EFEFEF');
  s.icon('Tip εικονίδιο', 'star', 70, y + h / 2, 24, C.ink);
  s.text('Tip κείμενο', [{ t: label + ' ', f: 'SB', color: C.red }, { t: text }], { x: 115, y: y + 20, maxWidth: 630, f: 'R', size: 19, color: C.ink, leading: 26 });
  return y + h;
}

// ----- BF category bars (alternating red / white, slanted) -----
async function catBars(s, cats, y, o = {}) {
  let yy = y;
  for (let i = 0; i < cats.length; i++) {
    const c = cats[i]; const red = i % 2 === 0;
    s.rect('Μπάρα ' + c.label, 70, yy, 660, 92, red ? C.red : C.white, { skew: 26 });
    if (c.img) await s.img('Προϊόν ' + c.label, c.img, red ? 560 : 90, yy - 18, { box: [130, 124] });
    s.text('Κατηγορία ' + c.label, c.label, { x: red ? 340 : 460, y: yy + 22, align: 'center', f: 'XCB', size: 48, color: red ? C.white : C.red });
    s.slice(0, yy - 10, 800, 112, c.link, c.label);
    yy += 112;
  }
  return yy;
}

// ----- price burst (hero) -----
function priceBurst(s, x, y, o) {
  // o: {from, now, label}
  if (o.label) { const lw = measure(o.label, 'XCB', 26) + 30; s.rect('Burst ετικέτα', x + 20, y, lw, 40, C.black, { skew: 8 }); s.text('Burst ετικέτα κείμενο', o.label, { x: x + 20 + lw / 2, y: y + 7, align: 'center', f: 'XCB', size: 26, color: C.white }); y += 44; }
  const nw = measure(o.now, 'XCB', 70) + 50;
  s.rect('Burst τιμή φόντο', x, y, nw, 92, C.red, { skew: 10 });
  s.text('Burst τιμή', o.now, { x: x + nw / 2, y: y + 12, align: 'center', f: 'XCB', size: 70, color: C.white });
  return y + 92;
}

// ----- light hero background decoration (white/grey with red diagonal stripes) -----
function heroDecorLight(s, h, o = {}) {
  s.poly('Κόκκινη διαγώνια 1', [[560, 0], [800, 0], [800, 120], [430, h * 0.62]], C.red, { opacity: 0.95 });
  s.poly('Κόκκινη διαγώνια 2', [[800, h * 0.30], [800, h * 0.46], [520, h * 0.82], [470, h * 0.82]], C.red, { opacity: 0.9 });
  s.poly('Γκρι διαγώνια', [[0, h * 0.55], [140, h * 0.42], [140, h * 0.47], [0, h * 0.62]], '#D9D9D9');
  s.poly('Μαύρη διαγώνια', [[0, 0], [70, 0], [0, 80]], C.black);
}
function heroDecorDark(s, h) {
  s.poly('Κόκκινη γραμμή 1', [[0, h * 0.18], [800, h * 0.05], [800, h * 0.055], [0, h * 0.185]], C.red, { opacity: 0.8 });
  s.poly('Κόκκινη γραμμή 2', [[0, h * 0.70], [800, h * 0.58], [800, h * 0.586], [0, h * 0.706]], C.red, { opacity: 0.6 });
}

async function bannerHero(nl, name, file, link, alt) {
  await nl.section(name, { link, alt }, async (s) => { const r = await s.img('Banner site (υπάρχον εικαστικό proteinmax.gr)', file, 0, 0, { w: 800 }); return r.h; });
}

module.exports = { setProducts, bannerHero, header, footer, titleBar, ctaBar, para, cardData, productCard, grid, wideCard, features2x2, tip, catBars, priceBurst, heroDecorLight, heroDecorDark, search, SITE, P };
