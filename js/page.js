/* Our page: words -> units -> full rows -> A4 sheets, set exactly like the approved sample. */
(function (root) {
  'use strict';
  const P = { text: null, am: {}, order: [], rules: null, count: new Map() };
  const WIDTH = 680, ROWS = 10, GAP = 12, BOX = 222;
  const esc = P.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const bare = P.bare = (f) => f.replace(/[()\[\]]/g, '');
  const cons = (f) => f.replace(/[^\u05d0-\u05ea']/g, '');
  const HEB = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'יא', 'יב', 'יג', 'יד', 'טו', 'טז', 'יז', 'יח', 'יט', 'כ'];
  const kind = P.kind = (f) => (cons(f) === "מתני'" ? 'm' : cons(f) === "גמ'" ? 'g' : '');
  P.part = (aid) => 'bavli/' + P.text.id + '/' + aid;

  P.init = function (text, rules) {
    P.text = text; P.rules = rules; P.titles = new Set(rules.titles);
    text.amudim.forEach((a) => { P.am[a.id] = a; P.order.push(a.id); a.w.forEach((w) => { const k = bare(w); P.count.set(k, (P.count.get(k) || 0) + 1); }); });
    // the Mishnas as the Gemara divides them: every Matnisin sign opens one
    P.mis = []; const C = text.chapters.map((c) => P.order.indexOf(c.from[0]) * 1e5 + c.from[1]); let per = 0, n = 0;
    text.amudim.forEach((a, ai) => a.w.forEach((w, i) => { if (kind(w) !== 'm') return; const at = ai * 1e5 + i; let c = 1; C.forEach((x, k) => { if (x <= at) c = k + 1; }); n = c === per ? n + 1 : 1; per = c; P.mis.push({ at, c, n }); }));
  };
  // which Mishnas the words a..b of an amud belong to: [[perek, from, to], ...]
  P.where = function (aid, a, b) {
    const o = P.order.indexOf(aid) * 1e5, out = [], before = P.mis.filter((m) => m.at <= o + a).pop();
    [before, ...P.mis.filter((m) => m.at > o + a && m.at <= o + b)].forEach((m) => { if (!m) return; const l = out[out.length - 1]; if (l && l[0] === m.c) l[2] = m.n; else out.push([m.c, m.n, m.n]); }); return out;
  };
  P.whereText = (x, he, noPerek) => x.map(([c, p, q], i) => (noPerek && !i ? '' : he ? `פרק ${HEB[c]}, ` : `Perek ${c}, `) + (he ? `משנה ${HEB[p]}${q > p ? '-' + HEB[q] : ''}` : `Misna ${p}${q > p ? '-' + q : ''}`)).join(' · ');

  // a translation already given to the same vocalised word earlier (never later) is offered further on
  const idx = new Map(), fkey = (x) => x.w.map((w) => bare(w.f)).join(' ');
  function given(aid) {
    const part = P.part(aid), key = Store.me + (Store.partRev[part] || 0), c = idx.get(aid); if (c && c.key === key) return c.map;
    let map = null; const has = (o) => { if (o) for (const k in o) if (k[0] === 'g') return true; return false; };
    if (has(Store.seed[part]) || has((Store.L[Store.OWNER] || {})[part]) || has((Store.L[Store.me] || {})[part])) { map = new Map(); P.model(aid, Store.val).units.forEach((x) => { if (x.g && !x.k) { const k = fkey(x); if (!map.has(k)) map.set(k, []); map.get(k).push([x.i, x.g]); } }); }
    idx.set(aid, { key, map }); return map;
  }
  function earlier(aid, x) {
    const k = fkey(x), at = P.order.indexOf(aid);
    for (let i = at; i >= 0; i--) { const m = given(P.order[i]), l = m && m.get(k); if (!l) continue; if (i < at) return l[l.length - 1][1]; for (let j = l.length - 1; j >= 0; j--) if (l[j][0] < x.i) return l[j][1]; }
    return '';
  }

  // earlier translations of the same word that say something else: [{g, at: [[aid, i], ...]}], the nearest first
  P.differs = function (aid, x) {
    if (!x || !x.g || x.k) return []; const k = fkey(x), at = P.order.indexOf(aid), low = (s) => s.toLowerCase().replace(/[.,;:!?]+$/, ''), by = new Map();
    for (let i = at; i >= 0; i--) { const m = given(P.order[i]), l = m && m.get(k); if (!l) continue; for (let j = l.length - 1; j >= 0; j--) if (i < at || l[j][0] < x.i) { const g = low(l[j][1]); if (!by.has(g)) by.set(g, { g: l[j][1], at: [] }); by.get(g).at.push([P.order[i], l[j][0]]); } }
    return by.has(low(x.g)) ? [] : [...by.values()];
  };

  // transliteration: Avraham's own list first, then the base list, then the rules
  let trc = new Map();
  P.forget = () => { trc = new Map(); };
  P.auto = (form) => { const k = bare(form); return k in P.rules.t ? { t: P.rules.t[k], q: [] } : Translit.auto(k, P.rules.names); };
  P.tr = function (form, val) {
    const k = bare(form), own = (val || Store.val)('rules', 't.' + k);
    if (own != null) return { t: own, q: [], own: true };
    let x = trc.get(k); if (!x) { x = P.auto(k); trc.set(k, x); } return x;
  };

  P.model = function (aid, val, who) {
    const offer = !val; val = val || Store.val; who = who || Store.me;
    const a = P.am[aid], part = P.part(aid), units = []; let u = null;
    a.w.forEach((base, i) => {
      const f = val(part, 'h.' + i) ?? base, k = kind(f), x = P.tr(f, val), w = { i, f, t: k ? '' : x.t, q: k ? [] : x.q };
      if (i && !k && u && !u.k && val(part, 'j.' + i)) u.w.push(w);
      else units.push(u = { i, k, w: [w] });
    });
    units.forEach((x) => {
      const g = val(part, 'g.' + x.i); x.g = g ?? ''; x.last = x.w[x.w.length - 1].i;
      x.name = x.w.every((w) => { const b = bare(w.f); return b in P.rules.names || P.titles.has(b); });
      x.auto = !x.k && x.w.every((w) => { const b = bare(w.f); return P.titles.has(b) || P.rules.names[b] === 0; }) ? x.w.map((w) => w.t).join(' ') : '';
      x.s = offer && !x.k && g == null ? earlier(aid, x) : ''; x.d = x.g || x.s || x.auto;
      x.title = x.w.length === 1 && P.titles.has(bare(x.w[0].f));
    });
    const notes = [];
    Store.keys(part, 'n.', who).forEach((key) => { const v = val(part, key); if (v && !v.d) notes.push({ id: key.slice(2), a: v.a, x: v.x, k: v.k || '', s: v.s || 0 }); });
    notes.sort((p, q) => p.a - q.a || p.s - q.s);
    return { aid, part, units, notes };
  };

  P.unitHtml = (u) => `<div class="u${u.k ? ' mk' : ''}${u.d ? '' : ' ng'}${u.s ? ' sg' : ''}${u.name ? ' nm' : ''}" data-i="${u.i}"><div class="ws">${u.w.map((w) => `<span class="w${w.q.length ? ' q' : ''}" data-w="${w.i}"><b lang="he" dir="rtl">${esc(w.f)}</b><i>${esc(w.t) || '&nbsp;'}</i></span>`).join('')}</div><div class="hu">${esc(u.d || (u.k === 'm' ? 'Misna' : u.k === 'g' ? 'Gemara' : ''))}</div></div>`;
  const SRC = { r: 'Rashi: ', t: 'Toszefot: ' };
  P.noteText = (n) => (n.k ? `<strong>${SRC[n.k]}</strong>` : '') + esc(n.x);
  P.noteHtml = (n, w, tall) => `<div class="e${tall ? ' tall' : ''}" data-n="${esc(n.id)}" style="width:${w}px${tall ? `;height:${tall * 96 - 18}px` : ''}"><p>${P.noteText(n)}</p></div>`;

  // ---- widths (measured once for every different content) ----
  let meas = null; const wu = new Map(), wn = new Map();
  function measurer() { if (!meas) { meas = document.createElement('div'); meas.id = 'meas'; meas.setAttribute('aria-hidden', 'true'); document.body.append(meas); } return meas; }
  const ukey = (u) => u.k + u.w.map((w) => w.f + '/' + w.t).join(' ') + '|' + u.d + (u.s ? '~' : '');
  function noteBox(n) {
    const key = n.k + n.x; if (wn.has(key)) return wn.get(key);
    const m = measurer(); m.innerHTML = `<div class="e"><p>${P.noteText(n)}</p></div>`;
    const e = m.firstChild, p = e.firstChild, lines = (w) => { e.style.width = w + 'px'; return Math.round(p.offsetHeight / 15); };
    let w = BOX, l = lines(w); while (l > 4 && w < WIDTH) { w = Math.min(WIDTH, w + 22); l = lines(w); }
    const r = { w, tall: l > 4 ? Math.ceil((l * 15 + 34) / 96) : 0 }; m.textContent = ''; wn.set(key, r); return r;
  }
  function measureUnits(units) {
    const miss = units.filter((u) => !wu.has(ukey(u))); if (!miss.length) return;
    const m = measurer(); m.innerHTML = miss.map(P.unitHtml).join('');
    miss.forEach((u, i) => wu.set(ukey(u), Math.ceil(m.children[i].getBoundingClientRect().width))); m.textContent = '';
  }
  // ---- rows: the whole amud is weighed, so every row is filled and the gaps stay even ----
  function rowsOf(items) {
    const n = items.length, best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(0); best[0] = 0;
    const relax = (i, j, c) => { if (best[i] + c < best[j]) { best[j] = best[i] + c; from[j] = i; } };
    for (let i = 0; i < n; i++) {
      let w = 0, st = 0;
      for (let j = i; j < n; j++) {
        const x = items[j];
        if (x.tall) { if (j === i) relax(i, i + 1, .5); break; }
        w += x.w + (j > i ? GAP : 0);
        if (w > WIDTH) { if (j === i) relax(i, i + 1, 60); break; }
        if (x.n && x.w > BOX) st += x.w * .3;
        const slack = Math.max(0, WIDTH - w - st), g = j - i; let c = g ? (slack / g / 13) ** 2 : (slack / 13) ** 2 * 1.5;
        if (j === n - 1) c = 0;
        if (items[i].n && i) c += 1.2;
        if (x.u && x.u.title && j < n - 1) c += 4;
        if (x.u && x.u.k && j < n - 1) c += 6;
        relax(i, j + 1, c + .4);
      }
    }
    const out = []; for (let j = n; j > 0; j = from[j]) out.push(items.slice(from[j], j)); return out.reverse();
  }
  P.sheets = function (m) {
    measureUnits(m.units);
    const items = []; let k = 0;
    m.units.forEach((u) => {
      items.push({ u, w: wu.get(ukey(u)) });
      while (k < m.notes.length && m.notes[k].a <= u.last) { const n = m.notes[k++], b = noteBox(n); items.push({ n, w: b.w, tall: b.tall }); }
    });
    const rows = rowsOf(items), sheets = []; let cur = null, room = 0;
    rows.forEach((r, ri) => {
      const h = r[0].tall || 1; if (h > room) { sheets.push(cur = { rows: [] }); room = ROWS; } room -= h;
      const last = ri === rows.length - 1, sum = r.reduce((s, x) => s + x.w, 0) + GAP * (r.length - 1), wide = r.filter((x) => x.n && x.w > BOX && !x.tall), grow = last || !wide.length ? 0 : Math.min((WIDTH - sum) / wide.length, 90);
      cur.rows.push(`<div class="row${last ? ' last' : ''}">${r.map((x) => (x.u ? P.unitHtml(x.u) : P.noteHtml(x.n, Math.round(x.w + (wide.includes(x) ? Math.max(0, grow) : 0)), x.tall))).join('')}</div>`);
      r.forEach((x) => { if (x.u) { if (cur.a == null) cur.a = x.u.i; cur.b = x.u.last; } });
    });
    const he = P.am[m.aid].he;
    return sheets.map((s, i) => ({ a: s.a, b: s.b, html: `<div class="sh"><span>${esc(P.text.hu)} ${m.aid}<em>${P.whereText(P.where(m.aid, s.a, s.b))}</em></span><span>${i + 1} / ${sheets.length}</span><span lang="he" dir="rtl">${esc(P.text.he)} ${he}</span></div><div class="rs">${s.rows.join('')}</div><div class="sf">Based on the Schottenstein Talmud with permission of the copyright holders, ArtScroll / Mesorah Publications, Ltd.<br>This text of the Babylonian Talmud was vocalized by Dicta: The Israel Center for Text Analysis (www.dicta.org.il). CC BY-SA.</div>` }));
  };
  root.Page = P;
})(window);
