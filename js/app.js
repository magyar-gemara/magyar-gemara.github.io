/* The editor: navigation, selecting, writing, proposals, saving, PDF. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), esc = Page.esc, M = Translit.M;
  const V = { aid: '2a', scope: 'amud', view: 'both', zoom: 1, sel: null, edit: null, let: null, sheet: null, tab: 'props' };
  const blocks = new Map(); let seen = null;
  const IC = { menu: 'M4 7h16M4 12h16M4 17h16', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', note: 'M4 5h16v11H9l-5 4z', cut: 'M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4', joinl: 'M20 5v14M16 12H4M9 7l-5 5 5 5', joinr: 'M4 5v14M8 12h12M15 7l5 5-5 5', pen: 'M4 20l4-1L20 7l-3-3L5 16z' };
  const ic = (n) => `<svg class="ic fx" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
  const owner = () => Store.me === Store.OWNER;
  const COL = ['#8a6a12', '#8a4fa3', '#b0562a', '#3f6fb5', '#6b7a1f', '#a83a62'];
  const color = (u) => (u === Store.OWNER ? '#044452' : COL[[...u].reduce((s, c) => s * 31 + c.charCodeAt(0) >>> 0, 7) % COL.length]);
  const uname = (u) => (Store.users[u] ? Store.users[u].n : u);
  const part = (aid) => Page.part(aid);
  let toastT, sticky = ''; const toast = (s, ms) => { const e = $('toast'); e.textContent = s; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = !sticky; if (sticky) e.innerHTML = sticky; }, ms || 3200); };
  const together = () => Sync.on && !!Sync.sess;   // working with the common sheet, not the trial
  const remember = () => { try { localStorage.setItem('mg-place', JSON.stringify({ aid: V.aid, scope: V.scope, view: V.view, zoom: V.zoom, lang: I18n.lang })); } catch (e) { /* optional */ } };

  // ================= drawing =================
  function build() {
    if (seen) seen.disconnect(); blocks.clear(); const box = $('sheets'); box.textContent = '';
    const ord = Page.order; let ids = [V.aid];
    if (V.scope === 'all') ids = ord;
    if (V.scope === 'perek') { const c = perekOf(V.aid); ids = ord.slice(ord.indexOf(c.from[0]), (nextOf(c) ? ord.indexOf(nextOf(c).from[0]) : ord.length - 1) + 1); }
    seen = new IntersectionObserver((es) => es.forEach((e) => { const b = blocks.get(e.target.dataset.aid); if (!b) return; if (e.isIntersecting) { if (!b.on) { b.on = true; redraw(b.aid); } } else if (b.on && ids.length > 1 && !(V.sel && V.sel.aid === b.aid)) { b.el.style.minHeight = b.el.offsetHeight + 'px'; b.on = false; b.el.textContent = ''; b.el.classList.remove('on'); } }), { root: $('our'), rootMargin: '900px 0px' });
    ids.forEach((aid) => { const el = document.createElement('div'); el.className = 'amud'; el.dataset.aid = aid; el.style.minHeight = Math.ceil(Page.am[aid].w.length / 10.5) * 108 + 'px'; box.append(el); blocks.set(aid, { aid, el, on: false }); seen.observe(el); });
    if (ids.length === 1) { blocks.get(V.aid).on = true; redraw(V.aid); $('our').scrollTop = 0; }
    else land(V.aid);
    $('main').dataset.side = V.scope === 'amud' && V.aid.endsWith('b') ? 'r' : 'l';
    track(true); head(); dock();
  }
  // go to an amud in a long view; the pages above it are drawn meanwhile, so aim twice
  function land(aid) {
    const b = blocks.get(aid); if (!b.on) { b.on = true; redraw(aid); } b.el.scrollIntoView(); track(true); let hand = false; const stop = () => { hand = true; };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((x) => addEventListener(x, stop, { once: true, passive: true })); [60, 250, 600].forEach((ms) => setTimeout(() => { if (!hand && !V.sel && blocks.get(aid) === b) { b.el.scrollIntoView(); track(true); } }, ms));
  }
  const perekOf = (aid) => { const c = Page.text.chapters, i = Page.order.indexOf(aid); return c.filter((x) => Page.order.indexOf(x.from[0]) <= i).pop(); };
  const nextOf = (c) => Page.text.chapters[c.n];
  function redraw(aid) {
    const b = blocks.get(aid); if (!b || !b.on) return;
    b.m = Page.model(aid); b.sh = Page.sheets(b.m); b.el.classList.add('on'); b.el.style.minHeight = '';
    while (b.el.children.length > b.sh.length) b.el.lastChild.remove();
    b.sh.forEach((s, i) => { let el = b.el.children[i]; if (!el) { el = document.createElement('section'); el.className = 'sheet'; b.el.append(el); } if (el._h !== s.html) { el.innerHTML = s.html; el._h = s.html; } el.dataset.k = i; });
    mark(aid);
  }
  // redraw without letting the place you look at move
  function steady(aid, f) {
    const sc = $('our'), q = () => (V.sel && V.sel.aid === aid ? elOf(V.sel) : null) || null, a = q(), y = a ? a.getBoundingClientRect().top : null;
    f(); redraw(aid); const o = Page.order.indexOf(aid); for (const b of blocks.values()) if (b.on && Page.order.indexOf(b.aid) > o) redraw(b.aid); const z = q(); if (z && y != null) sc.scrollTop += z.getBoundingClientRect().top - y;
    Vilna.paint(); head();
  }
  const unitEl = (aid, i) => { const b = blocks.get(aid); return b && b.on ? b.el.querySelector(`.u[data-i="${i}"]`) : null; };
  const unitOf = (aid, w, m) => { const us = (m || (blocks.get(aid) || {}).m || Page.model(aid)).units; return us.find((u) => w >= u.i && w <= u.last); };
  function elOf(s) { const b = blocks.get(s.aid); if (!b || !b.on) return null; if (s.n) return b.el.querySelector(`.e[data-n="${CSS.escape(s.n)}"]`); const u = unitOf(s.aid, s.w); return u ? unitEl(s.aid, u.i) : null; }
  function mark(aid) {
    const b = blocks.get(aid); if (!b || !b.on) return; const p = part(aid);
    b.el.querySelectorAll('.fls').forEach((e) => e.remove()); b.el.querySelectorAll('.sel,.mine').forEach((e) => e.classList.remove('sel', 'mine'));
    if (V.sel && V.sel.aid === aid) { const e = elOf(V.sel); if (e) { e.classList.add('sel'); if (V.sel.w != null) { const w = e.querySelector(`.w[data-w="${V.sel.w}"]`); if (w) w.classList.add('sel'); } } }
    const flags = new Map(), at = (el, h) => { if (el) flags.set(el, (flags.get(el) || '') + h); };
    const byWord = (w) => { const u = unitOf(aid, w, b.m); return u && unitEl(aid, u.i); };
    const place = (key, v) => { if (key.startsWith('n.')) { const e = b.el.querySelector(`.e[data-n="${CSS.escape(key.slice(2))}"]`); return e || (v && byWord(v.a)); } return byWord(+key.slice(2)); };
    groups().forEach((g) => {
      if (g.aid !== aid) return; const el = g.note ? place('n.' + g.id, g.note) : byWord(g.lo); if (!el) return;
      if (g.u === Store.me) el.classList.add('mine'); else at(el, `<span class="fl" style="--c:${color(g.u)}">${esc(uname(g.u).slice(0, 1))}</span>`);
    });
    const target = (o) => (o[0] === 'n' ? b.el.querySelector(`.e[data-n="${CSS.escape(o.slice(2))}"]`) : byWord(+o.slice(2)));
    Store.everyones(p, 'p.').forEach((x) => at(target(x.key.slice(2)), '<span class="fl tk">✓</span>'));
    const cms = new Map(); Store.everyones(p, 'c.').forEach((x) => { const e = target(x.v.o); if (e) cms.set(e, (cms.get(e) || false) || (!x.v.del && !closed(p, x.v.o))); }); cms.forEach((open, e) => at(e, `<span class="fl cm${open ? '' : ' z'}">…</span>`));
    b.m.units.forEach((u) => { if (u.g && differ(aid, u).length) at(unitEl(aid, u.i), '<span class="fl dd">≠</span>'); });
    flags.forEach((h, el) => { const s = document.createElement('span'); s.className = 'fls'; s.innerHTML = h; el.append(s); });
    wavy(aid);
  }
  // which sheet is being looked at -> the Vilna side follows
  let raf = 0; const track = (now) => { if (now) return trackNow(); if (!raf) raf = requestAnimationFrame(() => { raf = 0; trackNow(); }); };
  function trackNow() {
    const box = $('our').getBoundingClientRect(), y = box.top + box.height * .3; let hit = null;
    for (const b of blocks.values()) { if (!b.on || !b.sh) continue; const r = b.el.getBoundingClientRect(); if (r.bottom < box.top || r.top > box.bottom) continue; [...b.el.children].forEach((e, i) => { const q = e.getBoundingClientRect(); if (q.top <= y && q.bottom > y - 20) hit = [b, i]; }); if (!hit) hit = [b, 0]; }
    if (hit) setSheet(hit[0].aid, hit[1]);
  }
  function setSheet(aid, k) {
    const b = blocks.get(aid), s = b && b.sh && b.sh[k]; if (!s) return;
    V.sheet = { aid, k, a: s.a, b: s.b };
    if (aid !== V.aid && V.scope !== 'amud') { V.aid = aid; head(); remember(); }
    if (V.view !== 'our') Vilna.show(aid, s.a, s.b);
  }

  // ================= top bar =================
  function head() {
    const c = Store.can(); $('bundo').disabled = !c.undo; $('bredo').disabled = !c.redo;
    if ($('samud').value !== V.aid) $('samud').value = V.aid; const i = Page.order.indexOf(V.aid); $('bprev').disabled = i <= 0; $('bnext').disabled = i >= Page.order.length - 1;
    const n = (owner() ? groups().length : 0) + talks().filter((x) => x.last.u !== Store.me && !x.last.v.del).length + news().length; $('bmenu').innerHTML = ic('menu') + (n ? `<span id="cnt">${n}</span>` : '');
    document.querySelectorAll('#seg button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === V.view));
    const as = $('as'); if (Sync.on) { as.hidden = !inst || instNo; if (!as.hidden) as.innerHTML = `<span>${esc(t('instq'))}</span><button type="button" data-act="install">${esc(t('insty'))}</button><button type="button" data-act="instno">${esc(t('later'))}</button>`; return; }
    as.hidden = owner() && !(window.claude && window.claude.use); if (owner()) { if (!as.hidden) as.innerHTML = `<span>${esc(t('moved'))}</span><button type="button" data-act="backup">${esc(t('backup'))}</button>`; } else as.innerHTML = `<span>${esc(t('ashelper', { n: uname(Store.me) }))}</span><button type="button" data-act="toowner">${esc(t('back'))}</button>`;
  }
  function words() {
    const he = I18n.lang === 1; document.documentElement.lang = he ? 'he' : 'hu'; document.body.dir = he ? 'rtl' : 'ltr'; $('vt').dir = document.body.dir; document.title = t('title');
    $('ttl').textContent = t('title');
    const lab = (id, icon, k) => { $(id).innerHTML = ic(icon); $(id).title = t(k); $(id).setAttribute('aria-label', t(k)); };
    lab('bprev', he ? 'right' : 'left', 'prev'); lab('bnext', he ? 'left' : 'right', 'next'); lab('bundo', 'undo', 'undo'); lab('bredo', 'redo', 'redo'); lab('bplus', 'plus', 'bigger'); lab('bminus', 'minus', 'smaller');
    $('bmenu').title = t('menu'); $('bmenu').setAttribute('aria-label', t('menu')); $('blang').textContent = t('lang'); $('blang').lang = he ? 'hu' : 'he';
    $('samud').innerHTML = Page.text.chapters.map((c) => { const o = Page.order, a = o.indexOf(c.from[0]), n = nextOf(c), z = n ? o.indexOf(n.from[0]) : o.length; return `<optgroup label="${c.n}. ${esc(t('perek'))} · ${esc(c.he)}">${o.slice(a + (c.n > 1 ? 1 : 0), z + (n ? 1 : 0)).map((id) => `<option value="${id}">${he ? esc(Page.am[id].he) : esc(Page.text.hu) + ' ' + id} · ${Page.whereText(Page.where(id, 0, Page.am[id].w.length), he, true)}</option>`).join('')}</optgroup>`; }).join('');
    $('samud').setAttribute('aria-label', t('page')); $('sscope').setAttribute('aria-label', t('whole'));
    $('sscope').innerHTML = [['amud', 'page'], ['perek', 'perek'], ['all', 'whole']].map(([v, k]) => `<option value="${v}">${esc(t(k))}</option>`).join(''); $('sscope').value = V.scope;
    $('seg').innerHTML = [['vil', 'vil'], ['both', 'both'], ['our', 'ours']].map(([v, k]) => `<button type="button" data-v="${v}">${esc(t(k))}</button>`).join('');
    document.querySelector('.vp').dataset.err = t('noimg'); vtools(); stat(); head(); dock(); if (!$('panel').hidden) panel();
  }
  const hm = (d) => ' ' + new Date(d).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
  // [long, short, is it bad]: what is saved, and what has reached the common sheet
  function statText() {
    if (Store.broken) return [t('nosave'), '!', true]; if (!together()) return [t('saved') + (Store.savedAt ? hm(Store.savedAt) : ''), '✓', false];
    const n = Store.outCount(), y = Sync.state, up = n ? '↑' + n : '✓';
    if (y === 'busy' && (n || !Sync.last)) return [n ? t('upping', { n }) : t('downing'), n ? up : '…', false]; if (y === 'off') return [t(n ? 'offn' : 'offok', { n }), up, false];
    if (y === 'err' && Sync.fails > 1) return [t('uperr', { n }), '!' + n, true]; return [n ? t('waitn', { n }) : Sync.last ? t('upok') + hm(Sync.last) : t('saved'), up, false];
  }
  function stat() { const e = $('stat'), [l, s, bad] = statText(); e.classList.toggle('bad', bad); e.innerHTML = `<span class="lg">${esc(l)}</span><span class="sm">${esc(s)}</span>`; e.title = l; e.setAttribute('aria-label', l); const x = $('upstate'); if (x) x.textContent = l; }
  function vtools() {
    const f = Vilna.fix, own = V.sheet && Vilna.d && Vilna.marks(V.sheet.aid, V.sheet.a, V.sheet.b).own;
    $('vt').innerHTML = `<button type="button" data-v="out" aria-label="${t('smaller')}">${ic('minus')}</button><button type="button" data-v="in" aria-label="${t('bigger')}">${ic('plus')}</button><button type="button" data-v="fit">${esc(t('fitp'))}</button><span class="key" style="--c:#ffe45c">${esc(t('gemara'))}</span><span class="key" style="--c:#bfe8b8">${esc(t('nr'))}</span><span class="key" style="--c:#bcdcf7">${esc(t('nt'))}</span><span class="sp"></span>${owner() ? `<button type="button" data-v="fix">${ic(f ? 'check' : 'pen')}${esc(t(f ? 'fixdone' : 'fix'))}</button>` : ''}${f && own ? `<button type="button" data-v="auto">${esc(t('auto'))}</button>` : ''}${f ? `<div id="fixmsg">${esc(t(f.a == null ? 'fix1' : 'fix2'))}</div>` : ''}`;
  }
  function fitZoom() { const w = $('our').clientWidth; if (w > 60) $('sheets').style.zoom = Math.min(1.75, (w - 14) / 728) * V.zoom; }
  function setAmud(aid, w) {
    finish(); if (!Page.am[aid]) return; const b = blocks.get(aid); V.aid = aid; V.sel = w == null ? null : { aid, w }; V.let = null; Vilna.fix && Vilna.setFix(false);
    if (V.scope === 'amud' || !b) build(); else { land(aid); head(); dock(); }
    if (w != null) show(V.sel); remember();
  }
  function show(s) { const e = elOf(s); if (e) { mark(s.aid); e.scrollIntoView({ block: 'center' }); track(true); } dock(); Vilna.point(s.aid, s.w ?? null); }

  // ================= selecting and writing =================
  function select(aid, w) {
    const old = V.sel; V.sel = { aid, w }; if (!old || old.w !== w || old.aid !== aid) V.let = null;
    if (old && old.aid !== aid) mark(old.aid); mark(aid); dock(); const e = elOf(V.sel); if (e) { const k = e.closest('.sheet'); if (k) setSheet(aid, +k.dataset.k); } Vilna.point(aid, w);
  }
  function unselect() { const o = V.sel; V.sel = null; V.let = null; if (o) mark(o.aid); dock(); Vilna.point(null, null); }
  function editGloss(aid, i) {
    finish(); const u = unitOf(aid, i); if (!u) return; select(aid, u.w.some((w) => w.i === i) ? i : u.i);
    const box = unitEl(aid, u.i); if (!box) return; const inp = document.createElement('input');
    inp.className = 'gin'; inp.id = 'gin'; inp.lang = 'hu'; inp.value = u.d; inp.spellcheck = false; inp.autocomplete = 'off'; inp.enterKeyHint = 'next'; inp.setAttribute('aria-label', t('trans'));
    const size = () => { inp.style.width = Math.max(box.offsetWidth - 4, 70, Math.min(420, inp.value.length * 8.2 + 26)) + 'px'; keepIn(inp, box); }; size();
    inp.addEventListener('input', () => { size(); spellSoon(); }); box.append(inp); size(); V.edit = { k: 'g', aid, i: u.i, el: inp, was: u.d, offered: !u.g && !!u.d };
    inp.addEventListener('blur', () => setTimeout(() => { if (V.edit && V.edit.el === inp && document.activeElement !== inp) finish(); }, 0));
    inp.focus({ preventScroll: true }); inp.select(); reveal(box); dock();
  }
  // the writing field stays on the sheet, also at the first and the last word of a row
  function keepIn(inp, box) { const s = box.closest('.sheet').getBoundingClientRect(), b = box.getBoundingClientRect(), z = s.width / 728, c = (b.left + b.width / 2 - s.left) / z, h = parseFloat(inp.style.width) / 2 + 8; inp.style.transform = `translateX(calc(-50% + ${Math.max(h, Math.min(728 - h, c)) - c}px))`; }
  function reveal(e) { const s = $('our').getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.top < s.top + 8 || r.bottom > s.bottom - 26) e.scrollIntoView({ block: 'center', inline: 'nearest' }); }
  function editNote(aid, id) {
    finish(); const old = V.sel; V.sel = { aid, n: id }; V.let = null; if (old && old.aid !== aid) mark(old.aid); mark(aid);
    const e = elOf(V.sel), n = noteOf(aid, id); if (!e || !n) { dock(); return; }
    const ta = document.createElement('textarea'); ta.id = 'nin'; ta.lang = 'hu'; ta.value = n.x; ta.placeholder = t('nph'); ta.setAttribute('aria-label', t('nk'));
    const size = () => { ta.style.height = '78px'; ta.style.height = Math.max(78, ta.scrollHeight + 3) + 'px'; };
    ta.spellcheck = false; ta.addEventListener('input', () => { size(); spellSoon(); }); e.append(ta); V.edit = { k: 'n', aid, id, el: ta, was: n.x };
    ta.addEventListener('blur', () => setTimeout(() => { if (V.edit && V.edit.el === ta && document.activeElement !== ta) finish(); }, 0));
    ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); size(); reveal(e); dock();
  }
  const noteOf = (aid, id) => { const v = Store.val(part(aid), 'n.' + id); return v && !v.d ? v : null; };
  // put what is being typed into the layer
  function finish(yes) {
    pend(); const e = V.edit; if (!e) return; V.edit = null; const v = e.el.value.replace(/\s+/g, ' ').trim(); e.el.remove(); const p = part(e.aid);
    if (e.k === 'g') { if (v !== e.was || (yes && e.offered && v)) { steady(e.aid, () => Store.set(p, 'g.' + e.i, v)); const u = unitOf(e.aid, e.i); if (u && differ(e.aid, u).length) V.diff = { aid: e.aid, i: u.i }; else if (V.diff && V.diff.aid === e.aid && V.diff.i === e.i) V.diff = null; } }
    else { const n = noteOf(e.aid, e.id); if (n) { if (!v) { steady(e.aid, () => Store.set(p, 'n.' + e.id, { ...n, d: 1 })); if (V.sel && V.sel.n === e.id) V.sel = { aid: e.aid, w: n.a }; mark(e.aid); } else if (v !== n.x) steady(e.aid, () => Store.set(p, 'n.' + e.id, { ...n, x: v })); } }
    dock(); settle();
  }
  function step(d) {
    const e = V.edit, aid = e ? e.aid : V.sel.aid, us = Page.model(aid).units, at = e && e.k === 'g' ? e.i : (unitOf(aid, V.sel.w) || us[0]).i; let k = us.findIndex((u) => u.i === at) + d;
    finish(d > 0); while (us[k] && (us[k].k || (us[k].auto && !us[k].g && !us[k].s))) k += d;
    if (us[k]) editGloss(aid, us[k].i);
  }
  const join = (aid, a, b) => { const p = part(aid); steady(aid, () => Store.together(() => { const g = [a.g, b.g].filter(Boolean).join(' '); Store.set(p, 'j.' + b.i, 1); if (b.g) Store.set(p, 'g.' + b.i, ''); if (g !== a.g) Store.set(p, 'g.' + a.i, g); })); };
  const cur = () => { const s = V.sel; if (!s || s.w == null) return null; const us = Page.model(s.aid).units, k = us.findIndex((u) => s.w >= u.i && s.w <= u.last); return { s, us, k, u: us[k] }; };
  const letters = (f) => { const out = []; for (const c of f.normalize('NFC')) { if (Translit.isLetter(c)) out.push({ c, m: [] }); else if (Translit.isMark(c) && out.length && out[out.length - 1].m) out[out.length - 1].m.push(c); else out.push({ x: c }); } return out; };
  const VOWELS = [M.patach, M.kamec, M.cere, M.szegol, M.chirik, M.cholem, M.kubuc, M.sva, M.hpat, M.hseg, M.hkam];
  function setMark(mk) {
    const c = cur(); if (!c || V.let == null) return; const w = c.u.w.find((x) => x.i === c.s.w), L = letters(w.f), l = L[V.let]; if (!l || !l.m) return; let m = l.m.slice();
    if (mk === 'clear') m = []; else if (VOWELS.includes(mk)) { const had = m.includes(mk) || (mk === M.kamec && m.includes(M.kamecK)) || (mk === M.cholem && m.includes(M.cholem2)); m = m.filter((x) => !VOWELS.includes(x) && x !== M.kamecK && x !== M.cholem2); if (!had) m.push(mk); }
    else if (mk === M.sin || mk === M.szin) { const had = m.includes(mk); m = m.filter((x) => x !== M.sin && x !== M.szin); if (!had) m.push(mk); }
    else m = m.includes(mk) ? m.filter((x) => x !== mk) : [...m, mk];
    l.m = m; const f = L.map((x) => (x.x != null ? x.x : x.c + x.m.join(''))).join('').normalize('NFC');
    steady(c.s.aid, () => Store.set(part(c.s.aid), 'h.' + w.i, f)); dock();
  }
  function setTr(form, v) { v = v.trim(); if (!v) return; Store.set('rules', 't.' + Page.bare(form), v); everywhere(); toast(t(owner() ? 'savedn' : 'savedp', { n: Page.count.get(Page.bare(form)) || 1 })); }
  // the rules changed: every page on the screen
  function everywhere() { Page.forget(); const s = V.sel; for (const b of blocks.values()) if (b.on) { if (s && s.aid === b.aid) steady(b.aid, () => {}); else redraw(b.aid); } head(); dock(); }

  // ================= the dock =================
  const btn = (act, icon, k, cls, extra) => `<button type="button" class="bt ${cls || ''}" data-act="${act}" ${extra || ''}>${icon ? ic(icon) : ''}${esc(t(k))}</button>`;
  function dock() {
    const d = $('dock'), s = V.sel; if (!s) { d.hidden = true; d.innerHTML = ''; return; }
    d.hidden = false; const p = part(s.aid); let h = '', hh = '';
    if (s.n) {
      const n = noteOf(s.aid, s.n); if (!n) { V.sel = null; d.hidden = true; return; } hh = hist(s.aid, null, s.n);
      h = `${V.edit ? '<div class="dl" id="sp"></div>' : ''}<div class="dl">${btn('nmove', 'left', 'nleft', '', 'data-d="-1"')}${btn('nmove', 'right', 'nright', '', 'data-d="1"')}${btn('ndel', 'trash', 'ndel', 'no')}${talk(p, 'n.' + s.n, null)}${btn('done', 'check', 'done', 'pri x')}</div>${offers(s.aid, null, s.n)}${hh}`;
    } else {
      const c = cur(); if (!c || !c.u) { d.hidden = true; return; } const u = c.u, w = u.w.find((x) => x.i === s.w), L = letters(w.f), multi = u.w.length > 1, pv = c.us[c.k - 1], nx = c.us[c.k + 1];
      const acts = `${u.k ? '' : `${pv && !pv.k ? btn('joinp', 'joinl', 'joinp') : ''}${nx && !nx.k ? btn('joinn', 'joinr', 'joinn') : ''}${multi ? btn(V.edit ? 'splitl' : 'split', 'cut', V.edit ? 'splitl' : 'split') : ''}`}${btn('bubble', 'note', 'bubble')}`;
      if (V.edit && V.edit.k === 'g') h = `<div class="dl" id="sp"></div><div class="dl">${btn('stepp', 'left', 'prevu')}${btn('stepn', 'right', 'nextu', 'pri')}${acts}${btn('done', 'check', 'done', 'x')}</div>`;
      else {
        hh = hist(s.aid, u, null); const doubt = w.q.length ? `<span class="warn">${esc(t(w.q[0] === 'rov' ? 'abbr' : 'doubt'))}</span>` : '', own = Page.tr(w.f).own, n = Page.count.get(Page.bare(w.f)) || 1;
        h = `<div class="dl"><div class="lets">${L.map((l, i) => (l.x != null ? `<span>${esc(l.x)}</span>` : `<button type="button" data-act="let" data-i="${i}" aria-pressed="${V.let === i}">${l.c}${l.m.join('')}</button>`)).join('')}</div>${u.k ? '' : `<label class="trf"><span class="mut">${esc(t('translit'))}</span><input id="trin" value="${esc(w.t)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label>${btn('trsave', 'check', 'save1', 'ok')}${doubt}${own ? btn('trauto', '', 'byrule') : ''}<span class="mut">${esc(t('places', { n }))}</span>`}<button type="button" class="bt x" data-act="close" aria-label="${esc(t('close'))}">${ic('x')}</button></div>`;
        if (V.let != null && L[V.let] && L[V.let].m) h += palette(L[V.let]);
        h += `<div class="dl">${u.k ? '' : btn('gloss', 'pen', 'trans', 'pri')}${u.s ? `<button type="button" class="bt ok" data-act="sugok">${ic('check')}${esc(t('accept'))}: ${esc(u.s)}</button><span class="warn">${esc(t('sug'))}</span>` : ''}${acts}${u.g && differ(s.aid, u).length ? btn('dopen', '', 'before', '') : ''}${talk(p, 'u.' + u.i, u)}</div>${offers(s.aid, u, null)}${hh}`;
      }
    }
    const old = $('cmin'), keep = old && { o: old.form.dataset.o, v: old.value, f: document.activeElement === old };
    d.innerHTML = `<div class="dk">${diffHtml()}${h}</div>`; d.querySelectorAll('.df .mini').forEach((m) => { const x = m.querySelector('.sel'); if (x) m.scrollLeft = x.offsetLeft - m.offsetLeft - m.clientWidth / 2 + x.offsetWidth / 2; }); const ci = $('cmin');
    if (keep && ci && ci.form.dataset.o === keep.o) { ci.value = keep.v; if (keep.f) ci.focus({ preventScroll: true }); }
    if (V.edit) spell();
    const ti = $('trin'); if (ti) { const f = cur().u.w.find((x) => x.i === s.w).f; ti.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ti._save(); } if (e.key === 'Escape') { ti.value = Page.tr(f).t; ti.blur(); } }); ti._save = () => { if (ti._done) return; ti._done = true; setTr(f, ti.value); }; ti.addEventListener('change', () => ti._save()); }
  }
  const DOT = '\u25cc';
  function palette(l) {
    const vav = l.c === 'ו', a = [[M.patach, 'patach', 'á'], [M.kamec, 'kamec', 'o'], [M.cere, 'cere', 'e'], [M.szegol, 'szegol', 'e'], [M.chirik, 'chirik', 'i'], [M.cholem, 'cholem', 'o'], [M.kubuc, 'kubuc', 'u'], [M.sva, 'sva', ''], [M.hpat, 'hpat', 'á'], [M.hseg, 'hseg', 'e'], [M.hkam, 'hkam', 'o'], [M.dages, vav ? 'suruk' : 'dages', vav ? 'u' : '']];
    if (l.c === 'ש') a.push([M.sin, 'sin', 's'], [M.szin, 'szin', 'sz']);
    const on = (m) => l.m.includes(m) || (m === M.kamec && l.m.includes(M.kamecK)) || (m === M.cholem && l.m.includes(M.cholem2));
    return `<div class="pal">${a.map(([m, k, s]) => `<button type="button" data-act="mark" data-m="${m.charCodeAt(0)}" aria-pressed="${on(m)}"><b>${m === M.sin || m === M.szin ? 'ש' : vav && (m === M.dages || m === M.cholem) ? 'ו' : DOT}${m}</b>${esc(t('m_' + k))}${s ? ' · ' + s : ''}</button>`).join('')}<button type="button" class="clr" data-act="mark" data-m="0">${esc(t('clear'))}</button></div>`;
  }
  // ticks and comments of a unit or a bubble. Comments answer each other; the owner can close the discussion.
  const cid = (x) => x.u + '.' + x.key;
  const decided = (p, o) => (Store.rec(Store.OWNER, p, 'f.' + o) || {}).v || null;
  // what others wrote after the decision is an appeal: the decision stands, but the owner has to look at it again
  const appeals = (p, o, f) => Store.everyones(p, 'c.').filter((x) => x.v.o === o && x.u !== Store.OWNER && !x.v.del && (f.all ? !f.all.includes(cid(x)) : x.t > f.t));
  function closed(p, o) { const f = decided(p, o); return f && !appeals(p, o, f).length ? f : null; }
  let tmemo = { rev: -1 };
  function talks() {
    if (tmemo.rev === Store.rev) return tmemo.all; const all = [];
    Store.parts().forEach((p) => { const aid = p.split('/').pop(); if (!Page.am[aid]) return; const by = new Map(); Store.everyones(p, 'c.').forEach((x) => { if (!x.v.del) by.set(x.v.o, x); }); by.forEach((last, o) => { if (closed(p, o)) return; const n = o[0] === 'n' ? o.slice(2) : null, note = n && Store.val(p, o); if (n && (!note || note.d)) return; all.push({ aid, o, last, n, w: n ? note.a : +o.slice(2), appeal: !!decided(p, o) }); }); });
    all.sort((a, b) => Page.order.indexOf(a.aid) - Page.order.indexOf(b.aid) || a.w - b.w); tmemo = { rev: Store.rev, all }; return all;
  }
  // a comment that was typed but not sent is never lost
  function pend(now) {
    const i = $('cmin'); if (!i || (!now && document.activeElement === i)) return false; const v = i.value.trim(); if (!v) return false; i.value = '';
    const f = i.form.dataset, c = { o: f.o, x: v }; if (V.reply) c.to = V.reply; V.reply = null;
    Store.setRaw(f.p, 'c.' + Date.now().toString(36), c); mark(f.p.split('/').pop()); head(); return true;
  }
  function talk(p, target, u) {
    const mine = (o) => (u ? o[0] === 'u' && +o.slice(2) >= u.i && +o.slice(2) <= u.last : o === target);
    const tk = Store.everyones(p, 'p.').filter((x) => mine(x.key.slice(2))), me = tk.find((x) => x.u === Store.me), cm = Store.everyones(p, 'c.').filter((x) => mine(x.v.o));
    const wait = pending(V.sel), live = cm.filter((x) => !x.v.del), ids = new Set(cm.map(cid)), os = [...new Set(cm.map((x) => x.v.o))], tree = [];
    const dec = os.map((o) => decided(p, o)).filter(Boolean).pop() || null, fin = dec && !wait.length && os.every((o) => closed(p, o) || !live.some((x) => x.v.o === o)) ? dec : null;
    const later = new Set(fin ? [] : os.flatMap((o) => { const f = decided(p, o); return f ? appeals(p, o, f).map(cid) : []; })), app = !!dec && !fin && (later.size > 0 || wait.some((g) => g.list.some((x) => x.r.t > dec.t)));
    if (V.reply && !ids.has(V.reply)) V.reply = null; const to = V.reply && cm.find((x) => cid(x) === V.reply);
    const add = (x, d) => { tree.push([x, d]); cm.filter((y) => y.v.to === cid(x)).forEach((y) => add(y, d + 1)); }; cm.filter((x) => !x.v.to || !ids.has(x.v.to)).forEach((x) => add(x, 0));
    const line = ([x, d]) => { const f = fin && fin.c === cid(x), b = (act, k, cls) => `<button type="button" class="bt ${cls || ''}" data-act="${act}" data-id="${esc(cid(x))}" data-o="${esc(os.join(' '))}">${esc(t(k))}</button>`; const mineP = wait.filter((g) => g.u === x.u); if (x.v.del) return `<div class="cm-l${f ? ' z' : ''}" style="--d:${Math.min(d, 5)};--c:light-dark(${color(x.u)},#fff)"><b>${esc(uname(x.u))}:</b> <s class="mut">${esc(x.v.x)}</s><b class="mut">${esc(t('deleted'))}</b>${owner() ? `<button type="button" class="bt no" data-act="cmdel" data-u="${esc(x.u)}" data-k="${esc(x.key)}" aria-label="${esc(t('ndel'))}">${ic('x')}</button>` : ''}</div>`;
      const fl = x.u === Store.OWNER ? (wait.length ? t('cfinalno') : t('cfinal')) : mineP.length ? t('cfinalyes', { x: mineP.map(sayGroup).join(', ') }) : t('cfinal'); return `<div class="cm-l${f ? ' z' : ''}" style="--d:${Math.min(d, 5)};--c:light-dark(${color(x.u)},#fff)"><b>${esc(uname(x.u))}:</b> <span>${esc(x.v.x)}</span>${f ? `<b class="mut">✓ ${esc(t('isfinal'))}</b>` : app && dec.c === cid(x) ? `<b class="mut">✓ ${esc(t('sofar'))}</b>` : ''}${later.has(cid(x)) ? `<span class="pill wait">${esc(t('appeal'))}</span>` : ''}${b('reply', 'reply')}${owner() && !fin ? `<button type="button" class="bt ok" data-act="cfinal" data-id="${esc(cid(x))}" data-o="${esc(os.join(' '))}">${esc(fl)}</button>` : ''}${x.u === Store.me || owner() ? `<button type="button" class="bt no" data-act="cmdel" data-u="${esc(x.u)}" data-k="${esc(x.key)}" aria-label="${esc(t('ndel'))}">${ic('x')}</button>` : ''}</div>`; };
    return `<button type="button" class="bt ${me ? 'on' : ''}" data-act="tick" data-o="${esc(me ? me.key.slice(2) : target)}">${ic('check')}${esc(t(me ? 'ticked' : 'tick'))}${tk.length ? ` <span class="mut">${esc(tk.map((x) => uname(x.u)).join(', '))}</span>` : ''}</button><form class="cmf" data-p="${esc(p)}" data-o="${esc(to ? to.v.o : target)}"><button type="button" class="bt" data-act="who" title="${esc(t('who'))}" style="color:light-dark(${color(Store.me)},#fff);font-weight:600">${esc(uname(Store.me))}</button><input id="cmin" placeholder="${esc(to ? t('replyto', { n: uname(to.u) }) : !owner() && (fin || (!cm.length && hists.some((x) => x.st !== 'back'))) ? t('cmtapp') : t('cmt'))}" aria-label="${esc(t('cmt'))}" autocomplete="off"><button class="bt">${esc(t('send'))}</button>${to ? btn('unreply', '', 'cancel') : ''}</form>${btn('ask', '', 'ask')}${fin || live.length || (tree.length && wait.length) ? `<div class="dl" style="flex-basis:100%"><span class="pill ${fin ? fin.st || 'yes' : 'wait'}">${esc(t(fin ? 'st_' + (fin.st || 'final') : wait.length || live[live.length - 1].u !== Store.OWNER ? (app ? 'st_appeal' : 'st_wait') : 'st_reply'))}</span>${app ? `<span class="mut">${esc(t('sofar'))}:</span><span class="pill ${dec.st || 'yes'}">${esc(t('st_' + (dec.st || 'final')))}</span>${owner() ? `<button type="button" class="bt ok" data-act="keepdec" data-o="${esc(os.join(' '))}">${ic('check')}${esc(t('keepdec'))}</button>` : ''}` : ''}${fin && owner() ? `<button type="button" class="bt" data-act="reopen" data-o="${esc(os.join(' '))}">${esc(t('reopen'))}</button>` : ''}</div>` : ''}${tree.map(line).join('')}`;
  }

  // what still waits for the owner at the selected word or bubble
  const pending = (s) => { if (!s) return []; const u = s.n ? null : unitOf(s.aid, s.w); return s.n || u ? groupsAt(s.aid, u, s.n) : []; };
  const shutTalk = (p, o, v) => { const l = Store.everyones(p, 'c.').filter((x) => x.v.o === o); Store.setRaw(p, 'f.' + o, { ...v, all: l.map(cid), t: Math.max(Store.now(), ...l.map((x) => x.t)) }); };
  // the open discussions a proposal belongs to
  function related(g) { return talks().filter((x) => (g.form ? !x.n && Page.bare(Store.val(part(x.aid), 'h.' + x.w) ?? Page.am[x.aid].w[x.w]) === g.form : x.aid === g.aid && (g.note ? x.n === g.id : !x.n && x.w >= g.lo && x.w <= g.hi))).map((x) => [part(x.aid), x.o]); }
  // every discussion at the selected word or bubble, also the closed ones
  function threads(s) { if (!s) return []; const p = part(s.aid), u = s.n ? null : unitOf(s.aid, s.w); return [...new Set(Store.everyones(p, 'c.').map((x) => x.v.o))].filter((o) => (s.n ? o === 'n.' + s.n : u && o[0] === 'u' && +o.slice(2) >= u.i && +o.slice(2) <= u.last)).map((o) => [p, o]); }
  const sayVal = (k, v) => (k[0] === 'j' ? t(v ? 'joined' : 'apart') : k[0] === 'n' ? (v ? (v.d ? t('offerdel') : v.x) : t('empty')) : v == null || v === '' ? (k[0] === 't' ? Page.auto(k.slice(2)).t : t('empty')) : v);
  const sayGroup = (g) => g.list.map((x) => sayVal(x.key, x.r.v)).join(', ');
  function back(p, list) { finish(); Store.withdraw(p, list); if (p === 'rules') everywhere(); else { const aid = p.split('/').pop(); if (blocks.get(aid)) steady(aid, () => {}); mark(aid); } dock(); head(); if (!$('panel').hidden) panel(); }
  let hists = [];
  function hist(aid, u, nid) {
    const fits = (k) => (nid ? k === 'n.' + nid : /^[hjg]\./.test(k) && +k.slice(2) >= u.i && +k.slice(2) <= u.last), forms = u ? new Set(u.w.map((w) => Page.bare(w.f))) : null;
    hists = [...Store.history(part(aid), fits), ...(u ? Store.history('rules', (k) => k[0] === 't' && forms.has(k.slice(2))) : [])].sort((a, b) => a.t - b.t).slice(-4);
    return hists.map((h, k) => `<div class="dl hl" style="--c:light-dark(${color(h.u)},#fff)"><b>${esc(uname(h.u))}</b><span>${esc(h.list.map((x) => sayVal(x.key, x.v)).join(', '))}</span><span class="pill ${h.st}">${esc(t('st_' + h.st))}</span>${h.st === 'yes' && h.u === Store.me && !owner() ? `<button type="button" class="bt no" data-act="takeback2" data-k="${k}">${esc(t('takeback'))}</button>` : ''}</div>`).join('');
  }
  // what the owner should know: a helper deleted a comment or took a proposal back
  let nmemo = { rev: -1 };
  function news() {
    if (!owner()) return []; if (nmemo.rev === Store.rev) return nmemo.all; const all = [], seen = (p, u, k) => (Store.rec(Store.OWNER, p, 's.' + u + '.' + k) || {}).v;
    Store.parts().forEach((p) => {
      const aid = p === 'rules' ? null : p.split('/').pop(); if (aid && !Page.am[aid]) return;
      if (aid) Store.everyones(p, 'c.').forEach((x) => { if (x.v.del && x.u !== Store.OWNER && !seen(p, x.u, x.key)) { const o = x.v.o, n = o[0] === 'n' ? o.slice(2) : null, note = n && Store.val(p, o); all.push({ part: p, u: x.u, aid, n: note && !note.d ? n : null, w: n ? (note ? note.a : 0) : +o.slice(2), kind: 'newsdel', text: x.v.x, keys: [x.key], old: [], t: x.t }); } });
      Store.history(p, () => true).forEach((h) => { if (h.st !== 'back') return; const l = h.list.filter((x) => !seen(p, h.u, x.z)); if (!l.length) return; const k = l[0].key, n = k[0] === 'n' ? k.slice(2) : null, v = n && Store.final(p, k), ex = n ? l[0].v : null; all.push({ part: p, u: h.u, aid, n: v && !v.d ? n : null, w: n ? ex.a : +k.slice(2), kind: 'newsback', text: l.map((x) => (k[0] === 't' ? k.slice(2) + ' ' : '') + sayVal(x.key, x.v)).join(', '), keys: l.map((x) => x.z), old: l.filter((x) => x.r && x.r.was !== undefined && JSON.stringify(Store.final(p, x.key) ?? null) === JSON.stringify(x.v)), t: h.t }); });
    });
    nmemo = { rev: Store.rev, all: all.sort((a, b) => b.t - a.t) }; return nmemo.all;
  }
  function goTo(x) { setAmud(x.aid, x.n ? null : x.w); if (x.n) { V.sel = { aid: x.aid, n: x.n }; show(V.sel); } }
  // things to ask about
  function asks() { const own = Store.everyones('rules', 'q.'), have = new Set(own.map((x) => x.key)), seed = Store.seed.rules || {}; return [...Object.keys(seed).filter((k) => k[0] === 'q' && !have.has(k)).map((k) => ({ u: null, key: k, v: seed[k] })), ...own].filter((x) => !x.v.d); }
  const addAsk = (v) => Store.setRaw('rules', 'q.' + Date.now().toString(36), v);
  // the same word was translated otherwise before
  const differ = (aid, u) => { const d = (Store.rec(Store.me, part(aid), 'd.' + u.i) || {}).v; return d != null && d === u.g ? [] : Page.differs(aid, u); };
  function strip(aid, i) { const us = Page.model(aid).units, k = us.findIndex((u) => i >= u.i && i <= u.last); return `<span class="mini">${us.slice(Math.max(0, k - 7), k + 8).map((u) => (u === us[k] ? Page.unitHtml(u).replace('class="u', 'class="u sel') : Page.unitHtml(u))).join('')}</span>`; }
  function diffHtml() {
    const x = V.diff; if (!x) return ''; const u = unitOf(x.aid, x.i), l = u ? differ(x.aid, u) : []; if (!l.length) { V.diff = null; return ''; } const B = (act, s, k, cls, all) => `<button type="button" class="bt ${cls || ''}" data-act="${act}" data-k="${k ?? ''}" ${all ? 'data-all="1"' : ''}>${esc(s)}</button>`;
    return `<div class="df"><div class="dl"><b lang="he" dir="rtl" style="font:22px 'Cardo He',serif">${esc(u.w.map((w) => w.f).join(' '))}</b><span>${esc(t('now'))}: <b>${esc(u.g)}</b> · ${esc(t('before'))}: <b>${esc(l.map((e) => e.g).join(', '))}</b></span>${B('look', t('look'), '', x.open ? 'on' : 'pri')}${B('both2', t('both2'))}<button type="button" class="bt x" data-act="dclose" aria-label="${esc(t('close'))}">${ic('x')}</button></div>${x.open ? `<div class="cx"><b>${esc(t('now'))} · ${esc(x.aid)}</b>${strip(x.aid, x.i)}</div>` + l.slice(0, 4).map((e, k) => `<div class="cx"><b>${esc(t('before'))} · ${esc(e.at[0][0])}</b>${strip(e.at[0][0], e.at[0][1])}</div><div class="dl">${B('fixold', t('fixold', { x: u.g }), k)}${e.at.length > 1 ? B('fixold', t('fixolds', { n: e.at.length }), k, '', true) : ''}</div>`).join('') : ''}</div>`;
  }

  // ================= spelling =================
  const WORD = /[A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű]+/g, sp = { w: null, state: 'load', c: new Map(), ask: new Set() };
  const TERMS = 'gemara misna mishna rabbi rav rabban erev parnasza hashem smone eszré smini aceret sábát sabát sabbat sábesz jom tov ros hásáná hasana kipur szukkot szukot szukko pészach peszach sávuot savuot chanuka hanuka purim tóra talmud toszefot rashi rasi halácha halacha bracha brácha tefila kohen kohanim levita szanhedrin aggada hagada midras drasa baraita brajta tanna tannaita amora toszefta kiddus kidus havdala mincha maariv sachrit muszaf lulav etrog szukka mázkir pászuk pasuk kal vachomer chacham chachamim niszan ijar szivan tammuz tamuz av elul tisri chesvan kiszlev tevet svat adar taanit taanis perek jerusalmi bavli'.split(' ');
  function spOwn() {
    const s = new Set(TERMS); Object.keys(Page.rules.names).forEach((k) => { const x = Page.tr(k).t.replace(/^[^A-ZÁÉÍÓÖŐÚÜŰ]*/, ''); if (x.length > 2) s.add(x.toLowerCase()); });
    Store.keys('rules', 't.', Store.me).forEach((k) => { const v = Store.val('rules', k); if (v) (v.match(WORD) || []).forEach((x) => { if (x.length > 2) s.add(x.toLowerCase()); }); }); Store.everyones('rules', 'w.').forEach((x) => s.add(x.key.slice(2)));
    sp.c.clear(); sp.ask.clear(); if (sp.w) sp.w.postMessage({ own: [...s] });
  }
  function startSpell() {
    try {
      sp.w = new Worker('js/speller.js'); sp.w.onerror = () => { sp.state = 'fail'; spell(); };
      sp.w.onmessage = (e) => { if (e.data.fail) { console.warn('spelling', e.data.fail); sp.state = 'fail'; spell(); return; } sp.state = 'ok'; for (const w in e.data.r) { sp.c.set(w, e.data.r[w]); sp.ask.delete(w); } spell(); for (const b of blocks.values()) if (b.on) wavy(b.aid); };
      spOwn(); check(['a']); for (const b of blocks.values()) if (b.on) wavy(b.aid);
    } catch (e) { sp.state = 'fail'; }
  }
  // true when every word is already known; otherwise the answer comes later and draws again
  function check(ws) { const need = [...new Set(ws)].filter((w) => !sp.c.has(w)), send = need.filter((w) => !sp.ask.has(w)); if (send.length && sp.w && sp.state !== 'fail') { send.forEach((w) => sp.ask.add(w)); sp.w.postMessage({ words: send }); } return !need.length; }
  let spT; const spellSoon = () => { clearTimeout(spT); spT = setTimeout(spell, 220); };
  // what is worth showing: wrong words, and in a text without accents the words that have a twin with accents
  function flagged(text) { const ws = [...new Set(text.match(WORD) || [])], acc = /[áéíóöőúüű]/i.test(text); check(ws); return ws.map((w) => [w, sp.c.get(w)]).filter(([, r]) => r && !r.ok && (!r.soft || !acc || r.better)); }
  const sureOnes = () => (V.edit ? flagged(V.edit.el.value).filter(([, r]) => r.sure).map(([w, r]) => [w, r.alt[0]]) : []);
  function spell() {
    const box = $('sp'); if (!box || !V.edit) return; const text = V.edit.el.value, l = flagged(text), sure = l.filter(([, r]) => r.sure).length;
    box.innerHTML = sp.state === 'fail' ? `<span class="mut">${esc(t('spfail'))}</span>` : sp.state === 'load' ? `<span class="mut">${esc(t('spload'))}</span>` : !l.length ? (text.trim() ? `<span class="mut">${esc(t('spok'))}</span>` : '') : (sure > 1 ? btn('spall', 'check', 'fixall', 'pri') : '') + l.map(([w, r]) => `<span class="g">${r.soft ? `<span>${esc(w)}?</span>` : `<s>${esc(w)}</s>`}${r.alt.map((a) => `<button type="button" class="bt ${r.soft ? '' : 'ok'}" data-act="spfix" data-w="${esc(w)}" data-a="${esc(a)}">${esc(a)}</button>`).join('')}${r.soft ? '' : `<button type="button" class="bt" data-act="splearn" data-w="${esc(w)}" title="${esc(t('learn'))}" aria-label="${esc(t('learn'))}">${ic('check')}</button>`}</span>`).join('');
  }
  function fixWord(w, a) { const e = V.edit; if (!e) return; const at = e.el.selectionStart, v = e.el.value; e.el.value = v.replace(WORD, (x) => (x === w ? a : x)); const p = Math.max(0, at + e.el.value.length - v.length); e.el.setSelectionRange(p, p); e.el.dispatchEvent(new Event('input')); spell(); }
  // wrong words on the page get a wavy line (only on the screen)
  const waves = new Map();
  function wavy(aid) {
    if (!window.Highlight || !CSS.highlights || sp.state === 'fail' || !sp.w) return; const b = blocks.get(aid), out = []; if (!b || !b.on) { waves.delete(aid); return; }
    const ts = []; b.el.querySelectorAll('.u:not(.mk) .hu,.e p').forEach((e) => { const u = e.parentNode.dataset.i; if (u != null) { const x = b.m.units.find((y) => y.i === +u); if (!x || !x.g) return; } e.childNodes.forEach((n) => { if (n.nodeType === 3) ts.push(n); }); });
    check(ts.flatMap((n) => n.data.match(WORD) || [])); ts.forEach((n) => { for (const m of n.data.matchAll(WORD)) { const r = sp.c.get(m[0]); if (r && !r.ok && !r.soft) { const g = new Range(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); out.push(g); } } });
    waves.set(aid, out); for (const k of waves.keys()) if (!blocks.has(k)) waves.delete(k); CSS.highlights.set('bad', new Highlight(...[...waves.values()].flat()));
  }

  // ================= proposals =================
  // everything one helper changed on neighbouring words is one proposal; a change nobody would see is none
  let memo = { rev: -1 };
  function groups() {
    if (memo.rev === Store.rev && memo.me === Store.me) return memo.all;
    const out = [];
    Store.parts().forEach((p) => {
      const all = Store.proposals(p); if (!all.length) return;
      if (p === 'rules') { all.forEach((x) => out.push({ part: p, u: x.u, form: x.key.slice(2), list: [x] })); return; }
      const aid = p.split('/').pop(); if (!Page.am[aid]) return;
      const A = Page.model(aid, Store.final, Store.OWNER), B = {}, done = new Set();
      all.forEach((x) => {
        if (done.has(x.u + x.key)) return;
        if (x.key[0] === 'n') { out.push({ part: p, aid, u: x.u, note: x.r.v, id: x.key.slice(2), w: x.r.v.a, list: [x] }); return; }
        if (x.key[0] === 't') return;
        const m = B[x.u] = B[x.u] || Page.model(aid, Store.valAs(x.u), x.u); let lo = +x.key.slice(2), hi = lo;
        for (let go = true; go;) { go = false; [A, m].forEach((q) => q.units.forEach((u) => { if (u.last >= lo && u.i <= hi && (u.i < lo || u.last > hi)) { lo = Math.min(lo, u.i); hi = Math.max(hi, u.last); go = true; } })); }
        const list = all.filter((y) => y.u === x.u && /^[hjg]\./.test(y.key) && +y.key.slice(2) >= lo && +y.key.slice(2) <= hi); list.forEach((y) => done.add(y.u + y.key));
        const cut = (q) => q.units.filter((u) => u.i >= lo && u.last <= hi), units = cut(m);
        if (units.map(Page.unitHtml).join('') !== cut(A).map(Page.unitHtml).join('')) out.push({ part: p, aid, u: x.u, lo, hi, w: lo, units, list });
      });
    });
    const o = (g) => (g.aid ? Page.order.indexOf(g.aid) * 1e4 + g.w : -1); out.sort((x, y) => o(x) - o(y));
    memo = { rev: Store.rev, me: Store.me, all: out }; return out;
  }
  let offered = [];
  function offerHtml(g, far) {
    const k = offered.push(g) - 1, body = g.form ? `<span class="mini"><div class="u" style="height:auto;padding-bottom:6px"><div class="ws" style="border:0;height:58px"><span class="w"><b lang="he" dir="rtl">${esc(g.form)}</b><i>${esc(g.list[0].r.v)}</i></span></div></div></span><span class="mut">${esc(t('everywhere'))}</span>` : g.note ? (g.note.d ? `<span class="mini"><div class="e"><p><s>${Page.noteText(Store.final(g.part, 'n.' + g.id) || g.note)}</s></p></div></span><span class="mut">${esc(t('offerdel'))}</span>` : `<span class="mini"><div class="e"><p>${Page.noteText(g.note)}</p></div></span>`) : `<span class="mini">${g.units.map(Page.unitHtml).join('')}</span>`;
    return `<div class="of" style="--c:${color(g.u)}"><b>${esc(uname(g.u))} ${esc(t('offers'))}${far && g.aid ? ` · ${esc(g.aid)}` : ''}</b>${body}${owner() ? `<button type="button" class="bt ok" data-act="yes" data-k="${k}">${ic('check')}${esc(t('accept'))}</button><button type="button" class="bt no" data-act="no" data-k="${k}">${ic('x')}${esc(t('reject'))}</button>` : g.u === Store.me ? `<span class="pill wait">${esc(t('st_wait'))}</span><button type="button" class="bt no" data-act="takeback" data-k="${k}">${esc(t('takeback'))}</button>` : `<span class="pill wait">${esc(t('st_wait'))}</span>`}${far && g.aid ? `<button type="button" class="bt" data-act="goto" data-k="${k}">${esc(t('go'))}</button>` : ''}</div>`;
  }
  function offers(aid, u, nid) {
    offered = []; return groupsAt(aid, u, nid).map((g) => offerHtml(g)).join('');
  }
  function groupsAt(aid, u, nid) {
    const f = u && new Set(u.w.map((w) => Page.bare(w.f)));
    return groups().filter((g) => (nid ? g.aid === aid && g.id === nid : g.form ? f.has(g.form) : g.aid === aid && (g.note ? g.u !== Store.me && g.w >= u.i && g.w <= u.last && !Store.final(g.part, 'n.' + g.id) : g.lo <= u.last && g.hi >= u.i)));
  }
  function answer(k, ok) { const g = offered[k]; if (!g) return; finish(); Store.together(() => { Store.answer(g.part, g.list, ok); new Map([...related(g), ...($('panel').hidden ? threads(V.sel) : [])].map((x) => [x.join(' '), x])).forEach(([p, o]) => shutTalk(p, o, { st: ok ? 'yes' : 'no' })); }); if (g.part === 'rules') everywhere(); else if (blocks.get(g.aid)) steady(g.aid, () => {}); head(); dock(); if (!$('panel').hidden) panel(); }

  // ================= menu =================
  function panel() {
    const tabs = [['props', 'props'], ['rules', 'rules'], ['print', 'print'], ['save', 'save'], ['who', 'who']], b = $('panel');
    let h = `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${V.tab === k}">${esc(t(l))}</button>`).join('')}<button type="button" class="x" data-act="shut" aria-label="${esc(t('close'))}">${ic('x')}</button></div><div class="pb">`; const tabsHtml = h;
    if (V.tab === 'props') { offered = []; const g = groups(), k = talks(); h += g.length ? g.map((x) => offerHtml(x, true)).join('') : `<p class="mut">${esc(t('noprops'))}</p>`; { const w = news(), q = asks(); if (w.length) h = `<h2>${esc(t('news'))}</h2>` + w.map((x, i) => `<div class="of" style="--c:${color(x.u)}"><b>${x.aid ? esc(x.aid) + ' · ' : ''}${esc(uname(x.u))} ${esc(t(x.kind))}${x.old.length ? ' – ' + esc(t('newswas')) : ''}:</b><span style="flex:1">${esc(x.text)}</span>${x.old.length ? `<button type="button" class="bt no" data-act="revert" data-k="${i}">${esc(t('revert', { x: x.old.map((y) => sayVal(y.key, y.r.was)).join(', ') }))}</button>` : ''}${x.aid ? `<button type="button" class="bt" data-act="gonews" data-k="${i}">${esc(t('go'))}</button>` : ''}<button type="button" class="bt ok" data-act="seen" data-k="${i}">${esc(t('seen'))}</button></div>`).join('') + `<h2>${esc(t('props'))}</h2>` + h.slice(h.indexOf('<div class="pb">') + 16); if (w.length) h = tabsHtml + h;
      V.asksHtml = `<h2>${esc(t('asks'))}</h2>` + q.map((x, i) => `<div class="of" style="--c:#9a5b00"><span style="flex:1" dir="auto">${x.v.aid ? `<b>${esc(x.v.aid)}</b> · ` : ''}${esc(x.v.x)}</span>${x.v.aid ? `<button type="button" class="bt" data-act="goask" data-k="${i}">${esc(t('go'))}</button>` : ''}<button type="button" class="bt ok" data-act="askdone" data-k="${i}">${esc(t('askdone'))}</button></div>`).join('') + `<form class="cmf" id="addq" style="max-width:none;flex:none"><input id="newq" placeholder="${esc(t('asknew'))}" aria-label="${esc(t('asknew'))}" autocomplete="off"><button class="bt">${esc(t('add'))}</button></form>`; }
      if (k.length) h += `<h2>${esc(t('talks'))}</h2>` + k.map((x, i) => `<div class="of" style="--c:${color(x.last.u)}"><b>${esc(x.aid)} · ${esc(uname(x.last.u))}:</b>${x.appeal ? `<span class="pill wait">${esc(t('appeal'))}</span>` : ''}<span style="flex:1">${esc(x.last.v.x)}</span><button type="button" class="bt" data-act="gotalk" data-k="${i}">${esc(t('go'))}</button></div>`).join(''); }
    if (V.tab === 'props') h += V.asksHtml;
    if (V.tab === 'who' && together()) h += whoHtml();
    else if (V.tab === 'who') h += Object.keys(Store.users).map((u) => `<button type="button" class="usr" data-act="user" data-u="${esc(u)}" aria-pressed="${u === Store.me}"><span class="dot" style="--c:${color(u)}">${esc(uname(u).slice(0, 1))}</span><span>${esc(uname(u))}</span><span class="sp"></span><span class="mut">${esc(t(u === Store.OWNER ? 'final' : 'helper'))}</span></button>`).join('') + `<form class="cmf" id="addu" style="max-width:none;flex:none"><input id="newu" placeholder="${esc(t('addh'))}" aria-label="${esc(t('addh'))}" autocomplete="off"><button class="bt">${esc(t('add'))}</button></form>`;
    if (V.tab === 'save') h += `<p>${esc(t(together() ? 'saveinfo2' : 'saveinfo'))}</p>${together() ? `<p><b id="upstate">${esc(statText()[0])}</b></p><button type="button" class="bt pri" data-act="upnow" style="justify-content:center">${esc(t('upnow'))}</button>` : ''}${inst ? `<button type="button" class="bt" data-act="install" style="justify-content:center">${esc(t('inst'))}</button>` : ''}${pics == null ? '' : `<p class="mut">${esc(t('offline', { n: pics, m: Page.order.length }))}</p>`}<button type="button" class="bt ${together() ? '' : 'pri'}" data-act="backup" style="justify-content:center">${esc(t('backup'))}</button><label class="bt" style="justify-content:center;cursor:pointer">${esc(t('restore'))}<input type="file" id="file" accept=".json,application/json" hidden></label>`;
    if (V.tab === 'print' && window.claude && window.claude.use) h += `<p>${esc(t('noprint'))}</p>`;
    else if (V.tab === 'print') h += `<p class="mut">${esc(t('printinfo'))}</p>${[['sheet', 'psheet'], ['amud', 'pamud'], ['perek', 'pperek'], ['all', 'pall']].map(([v, k], i) => `<label class="ch"><input type="radio" name="ps" value="${v}" ${i === 1 ? 'checked' : ''}>${esc(t(k))}</label>`).join('')}<hr style="width:100%;border:0;border-top:1px solid var(--line)">${[['book', 'pbook'], ['wide', 'pwide']].map(([v, k], i) => `<label class="ch"><input type="radio" name="pm" value="${v}" ${i === 1 ? 'checked' : ''}>${esc(t(k))}</label>`).join('')}<button type="button" class="bt pri" data-act="print" style="justify-content:center">${esc(t('doprint'))}</button>`;
    if (V.tab === 'rules') {
      const own = [...Store.keys('rules', 't.', Store.me)].filter((k) => Store.val('rules', k) != null).map((k) => k.slice(2)), row = (f, v, x) => `<b lang="he">${esc(f)}</b><input data-form="${esc(f)}" value="${esc(v)}" aria-label="${esc(t('translit'))}" autocapitalize="off" autocomplete="off" spellcheck="false">${x}`;
      const ab = [], du = []; Page.count.forEach((n, f) => { if (Page.kind(f) || own.includes(f)) return; const a = Page.auto(f); if (a.q.includes('rov')) ab.push([f, a.t, n]); else if (a.q.length) du.push([f, a.t, n]); }); const by = (p, q) => q[2] - p[2];
      const num = (n) => `<span class="mut">${n}×</span>`, okb = (f, n) => `<span class="dl" style="gap:5px">${num(n)}<button type="button" class="bt ok" data-act="ruleok" data-f="${esc(f)}" title="${esc(t('good'))}" aria-label="${esc(t('good'))}">${ic('check')}</button></span>`;
      h += `<h2>${esc(t('ownlist'))}</h2>${own.length ? `<div class="rl">${own.map((f) => row(f, Store.val('rules', 't.' + f), `<button type="button" class="bt" data-act="ruleauto" data-f="${esc(f)}">${esc(t('byrule'))}</button>`)).join('')}</div>` : `<p class="mut">${esc(t('noown'))}</p>`}<h2>${esc(t('abbrs'))}</h2><div class="rl">${ab.sort(by).map(([f, v, n]) => row(f, v, okb(f, n))).join('')}</div><h2>${esc(t('doubts'))}</h2><div class="rl">${du.sort(by).slice(0, 60).map(([f, v, n]) => row(f, v, okb(f, n))).join('')}</div>`;
    }
    const top = b.querySelector('.pb') ? b.querySelector('.pb').scrollTop : 0, tab = b.dataset.tab; b.innerHTML = h + '</div>'; b.dataset.tab = V.tab; if (tab === V.tab) b.querySelector('.pb').scrollTop = top;
    b.hidden = false; $('shade').hidden = false;
  }
  // who works: at the final place everybody has his own name and password
  function whoHtml() {
    const me = Store.me, us = Store.users, ids = [Store.OWNER, ...Object.keys(us).filter((u) => u !== Store.OWNER)].filter((u) => us[u]), b = (act, k, u, cls) => `<button type="button" class="bt ${cls || ''}" data-act="${act}" data-u="${esc(u)}">${esc(t(k))}</button>`;
    const form = (u) => `<form class="pwf" data-pw="${esc(u)}">${u === me ? `<label>${esc(t('oldpw'))}<input name="old" type="password" autocomplete="current-password"></label>` : ''}<label>${esc(t('newpw'))}<input name="pw" type="${u === me ? 'password' : 'text'}" autocomplete="${u === me ? 'new-password' : 'off'}"></label><button class="bt pri">${esc(t('save1'))}</button></form>`;
    return ids.map((u) => `<div class="usr${u === me ? ' on' : ''}"><span class="dot" style="--c:${color(u)}">${esc(uname(u).slice(0, 1))}</span><span>${esc(uname(u))}${u === me ? ` (${esc(t('you'))})` : ''}</span><span class="sp"></span><span class="mut">${esc(t(u === Store.OWNER ? 'final' : us[u].off ? 'offed' : 'helper'))}</span>${u === me ? b('pwopen', 'chpw', u) : owner() ? b('pwopen', 'newpw', u) + b(us[u].off ? 'uon' : 'uoff', us[u].off ? 'unblock' : 'block', u, us[u].off ? '' : 'no') : ''}</div>${V.pwfor === u ? form(u) : ''}`).join('')
      + (owner() ? `<h2>${esc(t('newh'))}</h2><form class="pwf" id="adduser"><label>${esc(t('lname'))}<input name="name" autocomplete="off"></label><label>${esc(t('lpw'))}<input name="pw" type="text" autocomplete="off"></label><button class="bt pri">${esc(t('add'))}</button></form><p class="mut">${esc(t('needold'))}</p>` : `<p class="mut">${esc(t('whomine'))}</p>`)
      + `<button type="button" class="bt no" data-act="logout" style="justify-content:center">${esc(t('logout'))}</button>`;
  }
  const errText = (e) => t(['bad', 'wait', 'net', 'code', 'done', 'short', 'same', 'name'].includes(e) ? 'e_' + e : 'e_other');
  async function userDo(x, okText) { try { const r = await Sync.user(x); if (r.ok) { V.pwfor = null; if (!$('panel').hidden) panel(); toast(okText || t('pwok'), 6000); } else toast(errText(r.error), 5000); return r.ok; } catch (e) { toast(errText(e.net ? 'net' : 'x'), 5000); return false; } }

  // ================= login =================
  function away(on) { document.querySelectorAll('body>*:not(#login):not(#toast):not(script)').forEach((e) => { e.inert = on; }); $('login').hidden = !on; if (!on) $('login').textContent = ''; }
  const firstCode = () => (/[#&]elso=([^&]+)/.exec(location.hash) || [])[1] || '';   // after the #, so it is never sent to the web server
  function login(why) {
    finish(); shut(); const link = firstCode(), code = link || why === 'first', f = (id, k, type, ac) => `<label class="f">${esc(t(k))}<input id="${id}" type="${type}" autocomplete="${ac}" autocapitalize="off" spellcheck="false"></label>`, keep = $('lname') && $('lname').value; away(true); $('login').dir = document.body.dir;
    $('login').innerHTML = `<form id="lf"><h2><img src="img/gemara-192.png" width="44" height="44" alt="">${esc(t('title'))}</h2>${code ? `<p>${esc(t('lfirst'))}</p><input type="text" value="Avraham" autocomplete="username" hidden>${link ? '' : f('lcode', 'lcode', 'text', 'off')}${f('lpw', 'lpw', 'password', 'new-password')}${f('lpw2', 'lpw2', 'password', 'new-password')}` : `<p class="mut">${esc(t(why === 'gone' ? 'lgone' : 'linfo'))}</p>${f('lname', 'lname', 'text', 'username')}${f('lpw', 'lpw', 'password', 'current-password')}`}<label class="ch"><input type="checkbox" id="lshow">${esc(t('lshow'))}</label><p class="err" id="lerr" role="alert"></p><button class="bt pri" id="lgo">${esc(t('login'))}</button><button type="button" class="bt" id="llang">${esc(t('lang'))}</button></form>`;
    if (keep) $('lname').value = keep; $('lshow').onchange = (e) => ['lpw', 'lpw2'].forEach((i) => { if ($(i)) $(i).type = e.target.checked ? 'text' : 'password'; }); $('llang').onclick = () => { I18n.lang = 1 - I18n.lang; words(); remember(); login(why); };
    (link || (keep && !code) ? $('lpw') : code ? $('lcode') : $('lname')).focus(); if (!code && !why) Sync.hello().then((r) => { if (r.first && !Sync.sess && $('lname') && !$('lpw').value) login('first'); }).catch(() => {});
    $('lf').onsubmit = async (e) => {
      e.preventDefault(); e.stopPropagation(); const er = (x) => { $('lerr').textContent = errText(x); $('lgo').disabled = false; }, pw = $('lpw').value; $('lerr').textContent = ''; if (code && pw.length < 6) return er('short'); if (code && pw !== $('lpw2').value) return er('same'); $('lgo').disabled = true;
      let r; try { r = code ? await Sync.first(link || $('lcode').value, pw) : await Sync.login($('lname').value, pw); } catch (x) { return er(x.net ? 'net' : 'x'); }
      if (code && (r.ok || r.error === 'done')) { history.replaceState(null, '', location.pathname); if (!r.ok) { login('again'); return er('done'); } } if (!r.ok) return er(r.error);
      away(false); V.sel = null; V.let = null; V.pwfor = null; Page.forget(); words(); build(); spOwn(); toast(t(owner() ? 'hello' : 'helloh', { n: uname(Store.me) }), 6000); Sync.run();
    };
  }
  // the same device, two windows: only one may write
  let letGo = null;
  function single() {
    if (!Sync.on || !navigator.locks) return Promise.resolve();
    const bc = 'BroadcastChannel' in window ? new BroadcastChannel('magyar-gemara') : null, lost = () => { finish(); Store.flush(); setTimeout(() => { Store.stop = true; twice(); if (letGo) letGo(); }, 350); };
    if (bc) bc.onmessage = (e) => { if (e.data === 'give' && letGo) lost(); };
    const take = (o) => navigator.locks.request('magyar-gemara', o, (l) => (l ? new Promise((r) => { letGo = r; if (o.go) o.go(); }) : (o.no && o.no(), null))).catch(() => { if (letGo) { Store.stop = true; twice(); } });
    const twice = () => { away(true); $('login').innerHTML = `<div class="box"><h2>${esc(t('title'))}</h2><p>${esc(t('twice'))}</p><button type="button" class="bt pri" id="lhere">${esc(t('here'))}</button></div>`; $('lhere').onclick = () => { $('lhere').disabled = true; if (bc) bc.postMessage('give'); setTimeout(() => navigator.locks.request('magyar-gemara', { steal: true }, () => null).finally(() => location.reload()), 900); }; };
    return new Promise((go) => { take({ ifAvailable: true, go, no: () => { Store.stop = true; twice(); } }); });
  }

  // ================= what comes from the others =================
  let stale = new Set();
  function arrived(parts) { parts.forEach((p) => stale.add(p)); settle(); }
  // never while somebody is typing; the place he looks at stays where it is
  function settle() {
    if (!stale.size) return; const a = document.activeElement; if (V.edit || (a && a !== document.body && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !/radio|checkbox|file/.test(a.type))) return;
    const l = stale, sc = $('our'), box = sc.getBoundingClientRect(); stale = new Set(); if (l.has('rules')) { Page.forget(); spOwn(); }
    let at = null; for (const e of $('sheets').querySelectorAll('.u')) { const r = e.getBoundingClientRect(); if (r.bottom > box.top + 4) { at = [e.closest('.amud').dataset.aid, +e.dataset.i, r.top]; break; } }
    for (const b of blocks.values()) if (b.on) redraw(b.aid);
    if (at) { const u = unitOf(at[0], at[1]), e = u && unitEl(at[0], u.i); if (e) sc.scrollTop += e.getBoundingClientRect().top - at[2]; }
    if (V.sel && V.sel.n && !noteOf(V.sel.aid, V.sel.n)) V.sel = null; dock(); head(); if (V.view !== 'our') Vilna.paint(); if (!$('panel').hidden) panel();
  }
  document.addEventListener('focusout', () => setTimeout(settle, 80));

  const shut = () => { $('panel').hidden = true; $('shade').hidden = true; };
  async function backup() {
    Store.flush(); const d = new Date(), name = `magyar-gemara-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, blob = new Blob([JSON.stringify(Store.dump())], { type: 'application/json' });
    if (window.claude && window.claude.use) { try { const x = await window.claude.use('downloads'); if (!x) return toast(t('nofile')); await x.save({ filename: name, data: blob }); } catch (e) { /* the person said no */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function restore(f) { try { const n = Store.merge(JSON.parse(await f.text()), together() ? Store.me : null); Page.forget(); build(); panel(); toast(together() && !n ? t('restored0') : t('restored', { n }), 5000); if (together()) Sync.run(); } catch (e) { toast(t('badfile')); } }

  // ================= PDF =================
  async function layPaper(scope, mode) {
    finish(); const o = Page.order; let ids = [V.aid];
    if (scope === 'all') ids = o; if (scope === 'perek') { const c = perekOf(V.aid), n = nextOf(c); ids = o.slice(o.indexOf(c.from[0]), (n ? o.indexOf(n.from[0]) : o.length - 1) + 1); }
    let h = '';
    ids.forEach((aid) => Page.sheets(Page.model(aid)).forEach((s, k) => {
      if (scope === 'sheet' && V.sheet && (aid !== V.sheet.aid || k !== V.sheet.k)) return;
      const [w, hh] = Vilna.d[aid].s, mm = mode === 'wide' ? [140, 196] : [192, 278], z = Math.min(mm[0] / w, mm[1] / hh);
      const vil = `<div class="vpr" style="width:${w * z}mm;height:${hh * z}mm"><img src="${Vilna.src(aid)}" alt=""><svg viewBox="0 0 ${w} ${hh}">${Vilna.svg(aid, s.a, s.b)}</svg></div>`, our = `<div class="sheet">${s.html}</div>`, a = aid.endsWith('a');
      // 2a is always the left page and 2b the right one, as in the printed Gemara; the book opens from the right
      if (mode === 'wide') h += `<div class="spread"><div class="half">${a ? vil : our}</div><div class="half">${a ? our : vil}</div></div>`;
      else h += a ? `<div class="pp">${our}</div><div class="pp">${vil}</div>` : `<div class="pp">${vil}</div><div class="pp">${our}</div>`;
    }));
    $('print').innerHTML = `<style>@page{size:A4 ${mode === 'wide' ? 'landscape' : 'portrait'};margin:0}</style>` + h;
    await Promise.all([...$('print').querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  }
  async function print() {
    if (window.claude && window.claude.use) return toast(t('noprint'));
    const v = (n) => document.querySelector(`input[name=${n}]:checked`).value; await layPaper(v('ps'), v('pm')); shut(); window.print();
  }

  // ================= events =================
  const ACT = {
    close: () => { pend(true); finish(); unselect(); }, done: () => { pend(true); finish(true); dock(); }, trsave: () => $('trin')._save(),
    sugok: () => { const c = cur(); steady(c.s.aid, () => Store.set(part(c.s.aid), 'g.' + c.u.i, c.u.s)); dock(); },
    reply: (b) => { V.reply = b.dataset.id; dock(); $('cmin').focus(); }, unreply: () => { V.reply = null; dock(); }, who: () => { finish(); V.tab = 'who'; panel(); },
    cfinal: (b) => { const p = part(V.sel.aid), s = V.sel, u = b.dataset.id.split('.')[0], l = pending(s), hit = u === Store.OWNER ? l : l.filter((g) => g.u === u), ok = u !== Store.OWNER; Store.together(() => { hit.forEach((g) => Store.answer(g.part, g.list, ok)); b.dataset.o.split(' ').forEach((o) => shutTalk(p, o, { c: b.dataset.id, st: hit.length ? (ok ? 'yes' : 'no') : 'final' })); }); if (hit.some((g) => g.part === 'rules')) everywhere(); else steady(s.aid, () => {}); mark(s.aid); dock(); head(); },
    takeback: (b) => { const g = offered[+b.dataset.k]; if (g) back(g.part, g.list.map((x) => ({ key: x.key, v: x.r.v }))); }, takeback2: (b) => { const h = hists[+b.dataset.k]; if (h) back(h.part, h.list); },
    seen: (b) => { const x = news()[+b.dataset.k]; Store.together(() => x.keys.forEach((k) => Store.setRaw(x.part, 's.' + x.u + '.' + k, 1))); panel(); head(); },
    revert: (b) => { const x = news()[+b.dataset.k]; Store.together(() => { x.old.forEach((y) => Store.setRaw(x.part, y.key, y.r.was)); x.keys.forEach((k) => Store.setRaw(x.part, 's.' + x.u + '.' + k, 1)); }); if (x.part === 'rules') everywhere(); else if (blocks.get(x.aid)) steady(x.aid, () => {}); panel(); head(); },
    gonews: (b) => { const x = news()[+b.dataset.k]; shut(); goTo(x); },
    look: () => { V.diff.open = !V.diff.open; dock(); }, both2: () => { const x = V.diff, u = unitOf(x.aid, x.i); Store.setRaw(part(x.aid), 'd.' + x.i, u.g); V.diff = null; mark(x.aid); dock(); }, dclose: () => { V.diff = null; dock(); }, dopen: () => { const c = cur(); V.diff = { aid: c.s.aid, i: c.u.i, open: true }; dock(); },
    fixold: (b) => { const x = V.diff, u = unitOf(x.aid, x.i), e = differ(x.aid, u)[+b.dataset.k], l = b.dataset.all ? e.at : e.at.slice(0, 1); Store.together(() => l.forEach(([a, i]) => Store.set(part(a), 'g.' + i, u.g))); new Set(l.map((y) => y[0])).forEach((a) => { if (blocks.get(a) && blocks.get(a).on) redraw(a); }); steady(x.aid, () => {}); if (!differ(x.aid, unitOf(x.aid, x.i)).length) V.diff = null; dock(); head(); },
    ask: () => { const s = V.sel, c = s.n ? null : cur(), n = s.n && noteOf(s.aid, s.n); addAsk({ x: n ? n.x.slice(0, 90) : c.u.w.map((w) => w.f + ' ' + w.t).join(' '), aid: s.aid, w: n ? n.a : c.u.i, n: s.n || undefined }); toast(t('asked')); }, askdone: (b) => { const x = asks()[+b.dataset.k]; Store.setRaw('rules', x.key, { ...x.v, d: 1 }); if (x.u !== Store.me && x.u) Store.setRaw('rules', 'x.' + x.u + '.' + x.key, 1); panel(); }, goask: (b) => { const x = asks()[+b.dataset.k].v; shut(); goTo(x); },
    keepdec: (b) => { const s = V.sel, p = part(s.aid), l = pending(s); Store.together(() => { l.forEach((g) => Store.answer(g.part, g.list, false)); b.dataset.o.split(' ').forEach((o) => { const f = decided(p, o) || {}; shutTalk(p, o, { c: f.c ?? null, st: f.st || 'final' }); }); }); if (l.some((g) => g.part === 'rules')) everywhere(); else steady(s.aid, () => {}); mark(s.aid); dock(); head(); },
    reopen: (b) => { const p = part(V.sel.aid); Store.together(() => b.dataset.o.split(' ').forEach((o) => Store.setRaw(p, 'f.' + o, null))); mark(V.sel.aid); dock(); head(); },
    gotalk: (b) => { const x = talks()[+b.dataset.k]; shut(); goTo(x); },
    spfix: (b) => fixWord(b.dataset.w, b.dataset.a), spall: () => sureOnes().forEach(([w, a]) => fixWord(w, a)), splearn: (b) => { Store.setRaw('rules', 'w.' + b.dataset.w.toLowerCase(), 1); spOwn(); spell(); }, let: (b) => { const i = +b.dataset.i; V.let = V.let === i ? null : i; dock(); }, mark: (b) => setMark(+b.dataset.m ? String.fromCharCode(+b.dataset.m) : 'clear'),
    trauto: () => { const c = cur(), w = c.u.w.find((x) => x.i === c.s.w); Store.set('rules', 't.' + Page.bare(w.f), owner() ? null : Page.auto(w.f).t); everywhere(); },
    gloss: () => { const c = cur(); editGloss(c.s.aid, c.s.w); }, stepn: () => step(1), stepp: () => step(-1),
    joinn: () => { const ed = !!V.edit; finish(); const c = cur(); join(c.s.aid, c.u, c.us[c.k + 1]); if (ed) editGloss(c.s.aid, c.u.i); else dock(); },
    joinp: () => { const ed = !!V.edit; finish(); const c = cur(), p = c.us[c.k - 1]; join(c.s.aid, p, c.u); if (ed) editGloss(c.s.aid, p.i); else dock(); },
    split: () => { const c = cur(), w = c.s.w === c.u.i ? c.u.w[1].i : c.s.w; steady(c.s.aid, () => Store.set(part(c.s.aid), 'j.' + w, 0)); dock(); },
    splitl: () => { finish(); const c = cur(), u = c.u; if (u.w.length < 2) return; V.sel = { aid: c.s.aid, w: u.i }; steady(c.s.aid, () => Store.set(part(c.s.aid), 'j.' + u.last, 0)); editGloss(c.s.aid, u.i); },
    bubble: () => { finish(); const c = cur(), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5); steady(c.s.aid, () => Store.set(part(c.s.aid), 'n.' + id, { a: c.u.last, x: ' ', s: Date.now() })); editNote(c.s.aid, id); },
    ndel: () => { V.edit = null; const s = V.sel, n = noteOf(s.aid, s.n); steady(s.aid, () => Store.set(part(s.aid), 'n.' + s.n, { ...n, d: 1 })); redraw(s.aid); unselect(); },
    nmove: (b) => { finish(); const s = V.sel, n = noteOf(s.aid, s.n); if (!n) return; const us = Page.model(s.aid).units, k = us.findIndex((u) => n.a >= u.i && n.a <= u.last) + +b.dataset.d; if (us[k]) { steady(s.aid, () => Store.set(part(s.aid), 'n.' + s.n, { ...n, a: us[k].last })); mark(s.aid); const e = elOf(V.sel); if (e) reveal(e); dock(); } },
    tick: (b) => { const p = part(V.sel.aid), k = 'p.' + b.dataset.o, r = Store.rec(Store.me, p, k); Store.setRaw(p, k, r && r.v ? 0 : 1); mark(V.sel.aid); dock(); head(); },
    cmdel: (b) => { const p = part(V.sel.aid), r = Store.rec(b.dataset.u, p, b.dataset.k); if (b.dataset.u === Store.me && !r.v.del) Store.setRaw(p, b.dataset.k, { ...r.v, del: Date.now() }); else if (b.dataset.u === Store.me) Store.setRaw(p, b.dataset.k, null); else Store.setRaw(p, 'x.' + b.dataset.u + '.' + b.dataset.k, 1); mark(V.sel.aid); dock(); },
    yes: (b) => answer(+b.dataset.k, true), no: (b) => answer(+b.dataset.k, false), goto: (b) => { const g = offered[+b.dataset.k]; shut(); setAmud(g.aid, g.w); },
    shut, backup, print, upnow: () => { finish(); Store.flush(); Sync.run(); }, pwopen: (b) => { V.pwfor = V.pwfor === b.dataset.u ? null : b.dataset.u; panel(); const i = $('panel').querySelector('.pwf[data-pw] input'); if (i) i.focus(); },
    uoff: (b) => userDo({ what: 'off', id: b.dataset.u }, uname(b.dataset.u) + ': ' + t('offed')), uon: (b) => userDo({ what: 'on', id: b.dataset.u }, uname(b.dataset.u) + ': ' + t('helper')),
    logout: async () => { finish(); Store.flush(); if (Store.outCount()) await Sync.run(); if (Store.outCount()) return toast(t('logoutq', { n: Store.outCount() }), 6000); await Sync.logout(); login(); },
    install: async () => { if (!inst) return; const e = inst; e.prompt(); try { const r = await e.userChoice; if (r && r.outcome === 'accepted') inst = null; } catch (x) { /* closed */ } head(); if (!$('panel').hidden) panel(); }, instno: () => { instNo = true; try { localStorage.setItem('mg-inst', '1'); } catch (e) { /* optional */ } head(); }, reload: () => { finish(); Store.flush(); setTimeout(() => location.reload(), 350); }, toowner: () => be(Store.OWNER), user: (b) => be(b.dataset.u),
    ruleok: (b) => { const i = $('panel').querySelector(`input[data-form="${CSS.escape(b.dataset.f)}"]`); setTr(b.dataset.f, i.value); panel(); }, ruleauto: (b) => { Store.set('rules', 't.' + b.dataset.f, owner() ? null : Page.auto(b.dataset.f).t); everywhere(); panel(); }
  };
  function be(u) { finish(); Store.switchTo(u); V.sel = null; Page.forget(); Vilna.setFix(false); shut(); build(); vtools(); }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b); });
  $('dock').addEventListener('mousedown', (e) => { if (e.target.closest('[data-act=trsave]') || (V.edit && e.target.closest('button'))) e.preventDefault(); });   // keep the keyboard open
  $('sheets').addEventListener('click', (e) => {
    if (e.target.closest('.gin,textarea')) return; const a = e.target.closest('.amud'); if (!a) return; const aid = a.dataset.aid, n = e.target.closest('.e'), w = e.target.closest('.w'), h = e.target.closest('.hu');
    if (n) return editNote(aid, n.dataset.n); if (w) { finish(); return select(aid, +w.dataset.w); }
    if (h) { const i = +h.parentNode.dataset.i, u = unitOf(aid, i); if (u.k) { finish(); return select(aid, i); } return editGloss(aid, i); }
    finish(); unselect();
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target;
    if (f.id === 'adduser') { const name = f.elements.name.value.trim(), pw = f.elements.pw.value; if (name) userDo({ what: 'add', name, pw }, t('added', { n: name })); return; }
    if (f.dataset.pw) { userDo({ what: 'pw', id: f.dataset.pw, pw: f.elements.pw.value, old: f.elements.old ? f.elements.old.value : undefined }); return; }
    if (f.id === 'addu') { const v = $('newu').value.trim(); if (v) { Store.addUser(v); panel(); } return; }
    if (f.id === 'addq') { const v = $('newq').value.trim(); if (v) { addAsk({ x: v }); panel(); } return; }
    if (f.dataset.o && pend(true)) dock();
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'file' && e.target.files[0]) restore(e.target.files[0]); if (e.target.dataset && e.target.dataset.form) { setTr(e.target.dataset.form, e.target.value); panel(); } });
  document.addEventListener('keydown', (e) => {
    const z = (e.ctrlKey || e.metaKey) && !e.altKey, k = e.key.toLowerCase();
    if (V.edit && V.edit.k === 'g') {
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return step(e.shiftKey ? -1 : 1); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); return ACT.joinn(); } if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); return ACT.splitl(); }
    }
    if (V.edit && V.edit.k === 'n' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(); return dock(); }
    if (e.key === 'Escape' && V.reply) { V.reply = null; return dock(); }
    if (e.key === 'Escape') { if (!$('panel').hidden) return shut(); if (V.edit) { V.edit.el.value = V.edit.was; finish(); return dock(); } return unselect(); }
    if (z && !V.edit && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo('undo'); } if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); undo('redo'); } }
  });
  function undo(w) { finish(); const b = Store[w](); if (!b) return; const x = b[0]; if (x.part === 'rules') return everywhere(); const aid = x.part.split('/').pop(); if (aid !== V.aid && V.scope === 'amud') return setAmud(aid); if (V.sel && V.sel.n && !noteOf(V.sel.aid, V.sel.n)) V.sel = null; steady(aid, () => {}); dock(); vtools(); }
  $('stat').onclick = () => { finish(); V.tab = 'save'; panel(); };
  $('bmenu').onclick = () => { finish(); panel(); }; $('shade').onclick = shut; $('panel').addEventListener('click', (e) => { const b = e.target.closest('.tabs [data-tab]'); if (b) { V.tab = b.dataset.tab; panel(); } });
  const go = (d) => { const i = Page.order.indexOf(V.aid) + d; if (Page.order[i]) setAmud(Page.order[i]); }; $('bprev').onclick = () => go(-1); $('bnext').onclick = () => go(1);
  $('samud').onchange = (e) => setAmud(e.target.value); $('sscope').onchange = (e) => { finish(); V.scope = e.target.value; build(); remember(); };
  $('seg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; finish(); V.view = b.dataset.v; document.body.dataset.view = V.view; fitZoom(); track(true); head(); remember(); };
  $('bundo').onclick = () => undo('undo'); $('bredo').onclick = () => undo('redo');
  const zoom = (f) => { V.zoom = Math.min(2.2, Math.max(.5, V.zoom * f)); fitZoom(); if (V.sel) { const e = elOf(V.sel); if (e) reveal(e); } remember(); }; $('bplus').onclick = () => zoom(1.12); $('bminus').onclick = () => zoom(1 / 1.12);
  $('blang').onclick = () => { finish(); I18n.lang = 1 - I18n.lang; words(); remember(); };
  $('vt').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v; if (v === 'in') Vilna.zoom(1.25); if (v === 'out') Vilna.zoom(.8); if (v === 'fit') Vilna.toggleFit(); if (v === 'fix') { Vilna.setFix(!Vilna.fix); vtools(); } if (v === 'auto') { Vilna.auto(); vtools(); head(); } };
  $('our').addEventListener('scroll', () => track(), { passive: true }); new ResizeObserver(() => { fitZoom(); if (V.edit) reveal(V.edit.el.closest('.u,.e')); track(); }).observe($('our'));
  addEventListener('pagehide', () => { finish(); Store.flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { Store.flush(); } });
  Store.on(stat);

  let inst = null, instNo = false; try { instNo = !!localStorage.getItem('mg-inst'); } catch (e) { /* optional */ }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); inst = e; head(); if (!$('panel').hidden && V.tab === 'save') panel(); }); addEventListener('appinstalled', () => { inst = null; head(); });

  // the Vilna pages for work without internet, one after the other in the background
  let pics = null;
  async function keepPics() {
    const c = await caches.open('mg-pics-1'), have = new Set((await c.keys()).map((r) => r.url)); pics = 0;
    for (const aid of Page.order) { const u = new URL(Vilna.src(aid), location.href).href; if (!have.has(u)) { try { const r = await fetch(u); if (!r.ok) return; await c.put(u, r); } catch (e) { return; } } /* stored from here too: on the very first visit the worker is not in charge yet */ pics++; if (pics % 10 === 0 && V.tab === 'save' && !$('panel').hidden) panel(); }
  }

  // a new version of the app was downloaded: say so, and change only when he wants it
  function fresh(reg) {
    sticky = ''; if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { sticky = `${esc(t('fresh'))}<button type="button" class="bt" data-act="reload">${esc(t('reload'))}</button>`; const e = $('toast'); e.innerHTML = sticky; e.hidden = false; });
    let at = Date.now(); const look = () => { if (Date.now() - at > 1800e3 && navigator.onLine) { at = Date.now(); reg.update().catch(() => {}); } }; document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); }); setInterval(look, 600e3);
  }
  // the language is needed before anything else can be said
  function words0() { try { if (JSON.parse(localStorage.getItem('mg-place') || '{}').lang) I18n.lang = 1; } catch (e) { /* first visit */ } document.body.dir = I18n.lang ? 'rtl' : 'ltr'; }

  // ================= start =================
  (async function () {
    try {
      const get = (f) => fetch('data/' + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
      const fonts = Promise.all(['20px "Cardo He"', '13px "DV"', 'italic 13px "DV"', '700 13px "DV"'].map((f) => document.fonts.load(f, f.includes('Cardo') ? 'אבּ' : 'aá').catch(() => {})));
      const conf = await fetch('data/server.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})); Sync.on = !!conf.url; words0(); await single();
      const [text, rules, start, vil] = await Promise.all([get('taanit.json'), get('rules.json'), get('taanit.start.json'), get('taanit.vilna.json'), Store.load(), fonts]);
      Store.seed = start; Page.init(text, rules); Sync.start(conf); Sync.listen((w, x) => { if (w === 'data') arrived(x); if (w === 'state') stat(); if (w === 'users') { head(); if (!$('panel').hidden && V.tab === 'who' && !$('panel').contains(document.activeElement)) panel(); } if (w === 'login') login(x); }); Vilna.init($('vil'), vil);
      if (!Sync.on && !Object.keys(Store.users).some((u) => u !== Store.OWNER)) Store.meta('users', { ...Store.users, proba: { n: 'Próba segítő' } });
      try { const p = JSON.parse(localStorage.getItem('mg-place') || '{}'); if (Page.am[p.aid]) V.aid = p.aid; if (['amud', 'perek', 'all'].includes(p.scope)) V.scope = p.scope; V.view = ['our', 'both', 'vil'].includes(p.view) ? p.view : innerWidth >= 1000 ? 'both' : 'our'; if (p.zoom) V.zoom = p.zoom; if (p.lang) I18n.lang = 1; } catch (e) { /* first visit */ }
      document.body.dataset.view = V.view; Vilna.onword = (aid, w) => { if (blocks.get(aid) && blocks.get(aid).on) { finish(); V.sel = { aid, w }; V.let = null; show(V.sel); } else setAmud(aid, w); }; Vilna.onchange = () => { vtools(); head(); };
      $('wait').remove(); words(); fitZoom(); build(); if (Sync.on && !Sync.sess) login(); setTimeout(startSpell, 600);
    } catch (e) { console.error(e); $('wait').textContent = t('loaderr'); }
    if ('serviceWorker' in navigator && !(window.claude && window.claude.use)) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => { fresh(reg); return navigator.serviceWorker.ready; }).then(keepPics).catch(() => {});
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  })();
  window.App = { V, layPaper, setAmud, select, editGloss, finish, groups };
})();
