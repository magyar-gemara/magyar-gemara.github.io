/* The Vilna page: the scan, the part that belongs to our sheet, and corrections by hand. */
(function (root) {
  'use strict';
  const Z = { d: null, aid: null, sheet: null, fit: 'w', scale: 1, fix: null, word: null, onword: null, onchange: null };
  let el, sc, vp, img, svg;
  Z.src = (aid) => `img/${Page.text.id}/${aid}.webp`;
  Z.init = function (box, data) {
    Z.d = data; el = box;
    sc = el.querySelector('.vs'); vp = document.createElement('div'); vp.className = 'vp';
    img = new Image(); img.alt = ''; img.draggable = false; svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    vp.append(img, svg); sc.append(vp);
    img.addEventListener('error', () => el.classList.add('noimg')); img.addEventListener('load', () => el.classList.remove('noimg'));
    vp.addEventListener('click', click);
    new ResizeObserver(size).observe(sc);
    let d0 = 0, s0 = 1;   // two fingers
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    sc.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { d0 = dist(e.touches); s0 = Z.scale; } }, { passive: true });
    sc.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && d0) { e.preventDefault(); const r = sc.getBoundingClientRect(); zoomTo(s0 * dist(e.touches) / d0, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top); } }, { passive: false });
    sc.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); const r = sc.getBoundingClientRect(); zoomTo(Z.scale * (e.deltaY < 0 ? 1.1 : .91), e.clientX - r.left, e.clientY - r.top); } }, { passive: false });
  };
  function zoomTo(s, x, y) {
    const o = Z.scale; Z.fit = null; Z.scale = Math.min(3, Math.max(.15, s)); const px = (sc.scrollLeft + x) / o, py = (sc.scrollTop + y) / o;
    place(); sc.scrollLeft = px * Z.scale - x; sc.scrollTop = py * Z.scale - y;
  }
  Z.zoom = (f) => zoomTo(Z.scale * f, sc.clientWidth / 2, sc.clientHeight / 2);
  Z.toggleFit = () => { Z.fit = Z.fit === 'w' ? 'p' : 'w'; size(); reveal(); };
  function size() {
    if (!Z.aid) return; const [w, h] = Z.d[Z.aid].s, W = sc.clientWidth - 2, H = sc.clientHeight - 2; if (W < 40) return;
    if (Z.fit === 'w') Z.scale = W / w; else if (Z.fit === 'p') Z.scale = Math.min(W / w, H / h);
    place();
  }
  function place() { const [w, h] = Z.d[Z.aid].s; vp.style.width = w * Z.scale + 'px'; vp.style.height = h * Z.scale + 'px'; }

  // ---- places ----
  const W = (d, i) => ({ l: d.gw[i * 3], x0: d.gw[i * 3 + 1], x1: d.gw[i * 3 + 2] });
  function rects(L, s, e) {
    const o = [];
    if (e[0] < s[0]) return o;
    for (let i = s[0]; i <= e[0]; i++) { const [t, b, x0, x1] = L[i], a = i === e[0] ? e[1] : x0, z = i === s[0] ? s[1] : x1; if (z > a) o.push([a, t, z, b]); }
    return o;
  }
  const path = (r) => r.map(([a, t, z, b]) => `M${a} ${t}H${z}V${b}H${a}Z`).join('');
  function gemara(d, a, b) {
    const p = W(d, a), q = W(d, b), L = d.gl, first = a === 0 || W(d, a - 1).l !== p.l, last = b * 3 + 3 >= d.gw.length || W(d, b + 1).l !== q.l;
    return rects(L, [p.l, first ? L[p.l][3] : p.x1 + 4], [q.l, last ? L[q.l][2] : q.x0 - 4]);
  }
  // neighbouring comments that both belong here are painted in one piece
  function commentsPath(d, k, list) {
    const all = d[k], at = list.map((c) => all.indexOf(c)).sort((x, y) => x - y), out = [];
    for (let i = 0; i < at.length;) { let j = i; while (j + 1 < at.length && at[j + 1] === at[j] + 1 && all[at[j + 1]][3] >= all[at[j]][5] && all[at[j + 1]][3] - all[at[j]][5] < 3) j++; const a = all[at[i]], b = all[at[j]]; out.push(...rects(d[k + 'l'], [a[3], a[4]], [b[5], b[6]])); i = j + 1; }
    return path(out);
  }
  const comment = (d, k, c) => rects(d[k + 'l'], [c[3], c[4]], [c[5], c[6]]);
  // what belongs to the sheet with the words a..b: found by itself, then the owner's corrections
  Z.marks = function (aid, a, b) {
    const d = Z.d[aid], own = Store.final(Page.part(aid), 'm.' + a) || {}, g = own.g || [a, b], pick = (k) => {
      const s = new Set(d[k].filter((c) => c[1] >= g[0] && c[1] <= g[1]).map((c) => c[0])); const o = own[k] || {};
      for (const x in o) if (o[x]) s.add(x); else s.delete(x); return d[k].filter((c) => s.has(c[0]));
    };
    return { g, r: pick('r'), t: pick('t'), own: !!(own.g || own.r || own.t) };
  };
  Z.svg = function (aid, a, b) {
    const d = Z.d[aid], m = Z.marks(aid, a, b);
    return `<path class="hg" d="${path(gemara(d, m.g[0], m.g[1]))}"/><path class="hr" d="${commentsPath(d, 'r', m.r)}"/><path class="ht" d="${commentsPath(d, 't', m.t)}"/>`;
  };
  Z.show = function (aid, a, b, quiet) {
    if (!Z.d || !Z.d[aid]) return; const fresh = Z.aid !== aid, moved = fresh || !Z.sheet || Z.sheet[0] !== a;
    Z.aid = aid; Z.sheet = [a, b];
    if (fresh) { img.src = Z.src(aid); const [w, h] = Z.d[aid].s; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); Z.word = null; size(); }
    paint(); if (moved && !quiet) reveal();
  };
  function paint() {
    if (!Z.aid || !Z.sheet) return;
    let h = Z.svg(Z.aid, Z.sheet[0], Z.sheet[1]); const d = Z.d[Z.aid];
    const i = Z.fix && Z.fix.a != null ? Z.fix.a : Z.word;
    if (i != null && i * 3 < d.gw.length) { const w = W(d, i), l = d.gl[w.l]; h += `<rect class="${Z.fix && Z.fix.a != null ? 'st' : 'pt'}" x="${w.x0 - 3}" y="${l[0] + 1}" width="${w.x1 - w.x0 + 6}" height="${l[1] - l[0] - 2}" rx="3"/>`; }
    svg.innerHTML = h;
  }
  Z.paint = () => Z.aid && paint();
  Z.point = function (aid, i) { Z.word = i; if (aid === Z.aid) paint(); };
  function reveal() {
    const d = Z.d[Z.aid], r = gemara(d, Z.marks(Z.aid, ...Z.sheet).g[0], Z.sheet[1])[0]; if (!r) return;
    const y = r[1] * Z.scale, x = (r[0] + r[2]) / 2 * Z.scale;
    if (y < sc.scrollTop + 10 || y > sc.scrollTop + sc.clientHeight * .7) sc.scrollTo({ top: Math.max(0, y - 60), left: Math.max(0, x - sc.clientWidth / 2), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function hit(e) {
    const r = vp.getBoundingClientRect(), x = (e.clientX - r.left) / Z.scale, y = (e.clientY - r.top) / Z.scale, d = Z.d[Z.aid]; let best = null, bd = 30;
    for (let i = 0; i * 3 < d.gw.length; i++) { const w = W(d, i), l = d.gl[w.l]; if (y < l[0] || y > l[1]) continue; const q = x < w.x0 ? w.x0 - x : x > w.x1 ? x - w.x1 : 0; if (q < bd) { bd = q; best = i; } }
    if (best != null) return { w: best };
    for (const k of ['r', 't']) for (const c of d[k]) if (comment(d, k, c).some(([a, t, z, b]) => x >= a && x <= z && y >= t && y <= b)) return { k, c };
    return null;
  }
  function click(e) {
    const h = hit(e); if (!h) return;
    if (!Z.fix) { if (h.w != null && Z.onword) Z.onword(Z.aid, h.w); else if (h.c && Z.onword) Z.onword(Z.aid, h.c[1]); return; }
    const part = Page.part(Z.aid), key = 'm.' + Z.sheet[0], own = { ...(Store.final(part, key) || {}) };
    if (h.w != null) {
      if (Z.fix.a == null) { Z.fix.a = h.w; paint(); Z.onchange(); return; }
      own.g = [Math.min(Z.fix.a, h.w), Math.max(Z.fix.a, h.w)]; Z.fix.a = null;
    } else { const on = Z.marks(Z.aid, ...Z.sheet)[h.k].includes(h.c); own[h.k] = { ...(own[h.k] || {}), [h.c[0]]: on ? 0 : 1 }; }
    Store.set(part, key, own); paint(); Z.onchange();
  }
  Z.setFix = (on) => { Z.fix = on ? { a: null } : null; el.classList.toggle('fixing', !!on); paint(); };
  Z.auto = () => { Store.set(Page.part(Z.aid), 'm.' + Z.sheet[0], {}); if (Z.fix) Z.fix.a = null; paint(); };
  root.Vilna = Z;
})(window);
