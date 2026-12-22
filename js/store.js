/* What people write. Everyone writes only into his own layer: layer[user][part][key] = {v: value, t: time}.
   A record of the own layer that has already been uploaded also has s: 1 (see sync.js).
   The newest t wins, so two devices or several people never overwrite each other's work.
   Only the owner's layer is final; what a helper writes is a proposal until the owner accepts it.
   Parts:  'rules' (shared by every tractate) and 'bavli/taanit/2a' (one per amud).
   Keys:   h.<i> vocalisation of word i | j.<i> 1 = word i belongs to the unit before it | g.<i> translation of the unit starting at i
           n.<id> bubble {a: after word, x: text, k: ''|'r'|'t', d: 1 deleted} | m.<i> Vilna marks of the sheet starting at i
           t.<word> transliteration (rules) | c.<id> comment {o: target, x: text, to: comment it answers} | p.<target> tick
           f.<target> the owner closed the discussion {c: the accepted comment, st: yes|no|final, all: comments he has seen, t}; a later comment of somebody else is an appeal | w.<word> a word the spelling knows (rules)
           x.<user>.<key> comment removed by the owner
           r.<user>.<key> the owner's answer to a proposal {t: time of the proposal, ok: 1|0, v: proposed, was: before, b: answered together}
           z.<key> the helper took his proposal back {v, t, b} | s.<user>.<key> the owner has seen a withdrawal or a deleted comment
           d.<i> this translation differs from an earlier one on purpose | q.<id> to be asked {x: text, aid, w, n, d: 1 done} (rules) */
(function (root) {
  'use strict';
  const OWNER = 'avraham';
  const S = { OWNER, me: OWNER, users: { avraham: { n: 'Avraham' } }, L: {}, seed: {}, savedAt: 0, broken: false, rev: 0, skew: 0, marks: {}, sess: null };
  let db = null, timer = null, batch = null, undo = [], redo = [];
  S.partRev = {};
  const wait = new Set(), subs = [], out = new Map(); let marked = false;
  const tell = (w) => subs.forEach((f) => f(w));
  S.on = (f) => subs.push(f);

  function openDb() {
    return new Promise((ok) => {
      try {
        const r = indexedDB.open('magyar-gemara', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('layers'); r.result.createObjectStore('meta'); };
        r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
      } catch (e) { ok(null); }
    });
  }
  const ask = (rq) => new Promise((ok, no) => { rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error); });

  S.load = async function () {
    db = await openDb();
    if (!db) { S.broken = true; return; }
    const tx = db.transaction(['layers', 'meta']), l = tx.objectStore('layers'), m = tx.objectStore('meta');
    const [ks, vs, users, me, sess, marks] = await Promise.all([ask(l.getAllKeys()), ask(l.getAll()), ask(m.get('users')), ask(m.get('me')), ask(m.get('sess')), ask(m.get('marks'))]);
    ks.forEach((k, i) => { const p = k.indexOf('|'), u = k.slice(0, p); (S.L[u] = S.L[u] || {})[k.slice(p + 1)] = vs[i]; });
    if (users) S.users = users;
    if (me && S.users[me]) S.me = me;
    if (sess) { S.sess = sess; S.me = sess.me; } if (marks) S.marks = marks; S.scan();
  };
  function keep(u, part) { wait.add(u + '|' + part); clearTimeout(timer); timer = setTimeout(S.flush, 200); }
  S.flush = function () {
    clearTimeout(timer);
    if (!wait.size && !marked) return; if (S.stop) return;   // another window took over
    if (!db) { S.broken = true; tell('saved'); return; }
    const ks = [...wait], mk = marked; wait.clear(); marked = false;
    try {
      const tx = db.transaction(['layers', 'meta'], 'readwrite'), st = tx.objectStore('layers'); if (mk) tx.objectStore('meta').put(S.marks, 'marks');   // together, so nothing is skipped after a crash
      ks.forEach((k) => { const p = k.indexOf('|'); st.put(S.L[k.slice(0, p)][k.slice(p + 1)], k); });
      tx.oncomplete = () => { S.savedAt = Date.now(); S.broken = false; tell('saved'); };
      tx.onerror = tx.onabort = () => { ks.forEach((k) => wait.add(k)); marked = marked || mk; S.broken = true; tell('saved'); };
    } catch (e) { ks.forEach((k) => wait.add(k)); S.broken = true; tell('saved'); }
  };
  S.meta = function (k, v) { S[k] = v; if (db) try { db.transaction('meta', 'readwrite').objectStore('meta').put(v, k); } catch (e) { /* only a convenience */ } };

  S.now = () => Date.now() + S.skew;   // corrected by the server's clock when the device's own is wrong

  // ---- uploading: what the own layer has and the common sheet has not ----
  S.scan = function () { out.clear(); const a = S.L[S.me] || {}; for (const p in a) for (const k in a[p]) if (!a[p][k].s) out.set(p + '|' + k, 1); };
  S.outCount = () => out.size;
  S.unsent = function (max) { const l = []; for (const x of out.keys()) { const i = x.indexOf('|'), p = x.slice(0, i), k = x.slice(i + 1), r = S.rec(S.me, p, k); if (!r) { out.delete(x); continue; } l.push([p, k, r.t, JSON.stringify(r.v ?? null)]); if (l.length >= max) break; } return l; };
  S.sent = (list) => list.forEach(([p, k, t]) => { const r = S.rec(S.me, p, k); if (r && r.t === t && !r.s) { r.s = 1; out.delete(p + '|' + k); keep(S.me, p); } });
  // the common sheet is new or was emptied: everything of mine goes up again
  S.unsend = function (book) { const a = S.L[S.me] || {}; for (const p in a) if (p === book || p.startsWith(book + '/')) { for (const k in a[p]) { delete a[p][k].s; out.set(p + '|' + k, 1); } keep(S.me, p); } };
  // what others send is checked before it is used: every kind of record has its own shape
  const str = (x) => typeof x === 'string' && x.length < 20000, num = (x) => typeof x === 'number' && x >= 0, id = /^[a-zA-Z0-9_-]{1,60}$/;
  const SHAPE = {
    h: str, g: str, t: str, d: str, j: num, p: num, w: num, s: num, x: num,
    n: (v) => num(v.a) && str(v.x) && (v.k == null || ['', 'r', 't'].includes(v.k)) && (v.s == null || num(v.s)),
    c: (v) => typeof v.o === 'string' && /^(u\.\d+|n\.[a-zA-Z0-9_-]+)$/.test(v.o) && str(v.x) && (v.to == null || str(v.to)),
    q: (v) => str(v.x) && (v.aid == null || /^\d+[ab]$/.test(v.aid)) && (v.w == null || num(v.w)) && (v.n == null || id.test(v.n))
  };
  const good = (k, v) => { const c = k[0], r = k.slice(2); if ('hgjdm'.includes(c) && !/^\d+$/.test(r)) return false; if ('ncq'.includes(c) && !id.test(r)) return false; if (v === null) return true; if (c === 'z') return good(r, v.v ?? null) && num(v.b); const f = SHAPE[c]; return !f || !!f(v); };
  // rows [who, part, key, t, value as JSON] from the common sheet; gives back the parts that changed
  S.pull = function (rows) {
    const hit = new Set();
    rows.forEach(([u, p, k, t, j]) => {
      let v; try { v = JSON.parse(j); if (u !== OWNER && !good(k, v)) return; } catch (e) { return; } const o = S.rec(u, p, k), mine = u === S.me, now = o ? JSON.stringify(o.v ?? null) : null;
      if (o && (o.t > t || (o.t === t && now >= j))) { if (mine && o.t === t && now === j && !o.s) S.sent([[p, k, t]]); return; }
      const a = (S.L[u] = S.L[u] || {}); (a[p] = a[p] || {})[k] = mine ? { v, t, s: 1 } : { v, t }; if (mine) out.delete(p + '|' + k); keep(u, p); S.rev++; S.partRev[p] = (S.partRev[p] || 0) + 1; hit.add(p);
    });
    return hit;
  };
  S.keepMarks = () => { marked = true; clearTimeout(timer); timer = setTimeout(S.flush, 200); };

  const rec = (u, part, key) => { const a = S.L[u] && S.L[u][part]; return a ? a[key] : undefined; };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  S.rec = rec;
  // the final value
  S.final = function (part, key) {
    const r = rec(OWNER, part, key); if (r && r.v != null) return r.v;
    const s = S.seed[part]; return s ? s[key] : undefined;
  };
  // a helper's proposal that still waits for an answer
  S.waiting = function (u, part, key) {
    const r = u === OWNER ? null : rec(u, part, key);
    if (!r || r.v == null) return null;
    const a = rec(OWNER, part, 'r.' + u + '.' + key);
    if (a && a.v && a.v.t >= r.t) return null;
    const f = S.final(part, key); if (key[0] === 'n' && r.v.d && (!f || f.d)) return null;
    return same(r.v, f) ? null : r;
  };
  S.valAs = (u) => (part, key) => { const p = S.waiting(u, part, key); return p ? p.v : S.final(part, key); };
  S.val = (part, key) => (S.me === OWNER ? S.final(part, key) : S.valAs(S.me)(part, key));
  S.keys = function (part, prefix, u) {
    const out = new Set();
    [S.seed[part], (S.L[OWNER] || {})[part], u && u !== OWNER ? (S.L[u] || {})[part] : null].forEach((o) => { if (o) for (const k in o) if (k.startsWith(prefix)) out.add(k); });
    return out;
  };
  // comments and ticks: everybody's, no acceptance needed
  S.everyones = function (part, prefix) {
    const out = [];
    for (const u in S.L) { const o = S.L[u][part]; if (o) for (const k in o) if (k.startsWith(prefix) && o[k].v && !(rec(OWNER, part, 'x.' + u + '.' + k) || {}).v) out.push({ u, key: k, v: o[k].v, t: o[k].t }); }
    const born = (x) => (x.key[0] === 'c' && parseInt(x.key.slice(2), 36)) || x.t; return out.sort((a, b) => born(a) - born(b));   // a deleted comment keeps its place
  };
  S.isProposal = (k) => /^[hjgnt]\./.test(k);
  S.helpers = () => Object.keys(S.L).filter((u) => u !== OWNER);
  S.proposals = function (part, but) {
    const out = [];
    S.helpers().forEach((u) => { if (u === but) return; const o = S.L[u][part]; if (o) for (const k in o) if (S.isProposal(k)) { const r = S.waiting(u, part, k); if (r) out.push({ u, part, key: k, r }); } });
    return out;
  };
  S.parts = () => { const s = new Set(); for (const u in S.L) for (const p in S.L[u]) s.add(p); return [...s]; };

  function put(u, part, key, v) {
    const a = (S.L[u] = S.L[u] || {}), b = (a[part] = a[part] || {}), old = b[key];
    b[key] = { v, t: Math.max(S.now(), old ? old.t + 1 : 0) }; S.rev++; if (u === S.me) out.set(part + '|' + key, 1); S.partRev[part] = (S.partRev[part] || 0) + 1;
    keep(u, part); return old;
  }
  S.set = function (part, key, v) {
    if (same(S.val(part, key), v)) return false;
    const old = put(S.me, part, key, v), one = { u: S.me, part, key, old: old ? old.v : null, now: v };
    if (batch) batch.push(one); else { undo.push([one]); redo = []; }
    return true;
  };
  S.setRaw = function (part, key, v) { const old = put(S.me, part, key, v), one = { u: S.me, part, key, old: old ? old.v : null, now: v }; if (batch) batch.push(one); else { undo.push([one]); redo = []; } };
  // several changes that are undone together
  S.together = function (f) { if (batch) return f(); batch = []; try { f(); } finally { if (batch.length) { undo.push(batch); redo = []; if (undo.length > 300) undo.shift(); } batch = null; } };
  S.undo = () => { const b = undo.pop(); if (!b) return null; b.slice().reverse().forEach((x) => put(x.u, x.part, x.key, x.old)); redo.push(b); return b; };
  S.redo = () => { const b = redo.pop(); if (!b) return null; b.forEach((x) => put(x.u, x.part, x.key, x.now)); undo.push(b); return b; };
  S.can = () => ({ undo: undo.length > 0, redo: redo.length > 0 });
  S.switchTo = function (u) { S.flush(); undo = []; redo = []; S.meta('me', u); S.scan(); };
  S.addUser = function (name) {
    let id = name.normalize('NFD').toLowerCase().replace(/[^a-z0-9\u05d0-\u05ea]/g, '') || 'u'; while (S.users[id]) id += '2';
    S.meta('users', { ...S.users, [id]: { n: name } }); return id;
  };
  S.answer = function (part, list, ok) { const b = Date.now(); S.together(() => list.forEach(({ u, key, r }) => { const was = S.final(part, key) ?? null; if (ok) S.set(part, key, r.v); S.setRaw(part, 'r.' + u + '.' + key, { t: r.t, ok: ok ? 1 : 0, v: r.v, was, b }); })); };

  // a helper takes a proposal back; it leaves a trace, also when it was accepted before
  S.withdraw = function (part, list) { const b = Date.now(); S.together(() => list.forEach(({ key, v }) => { S.setRaw(part, key, null); S.setRaw(part, 'z.' + key, { v, b }); })); };
  // how the proposals about something ended: accepted, rejected, taken back
  S.history = function (part, fits) {
    const m = new Map(), add = (id, u, st, t, x) => { const o = m.get(id) || { u, st, t, part, list: [] }; o.list.push(x); m.set(id, o); };
    const a = (S.L[OWNER] || {})[part] || {};
    for (const u of S.helpers()) {
      const L = S.L[u][part] || {}, back = {};
      for (const k in L) if (k.startsWith('z.') && L[k].v && fits(k.slice(2)) && !((L[k.slice(2)] || {}).v != null)) { const key = k.slice(2), r = (a['r.' + u + '.' + key] || {}).v; back[key] = 1; add(u + 'z' + L[k].v.b, u, 'back', L[k].t, { key, v: L[k].v.v, r: r && r.ok ? r : null, z: k }); }
      for (const k in a) if (k.startsWith('r.' + u + '.') && a[k].v) { const key = k.slice(3 + u.length), r = a[k].v; if (!fits(key) || back[key] || S.waiting(u, part, key)) continue; const v = r.v !== undefined ? r.v : (L[key] || {}).v; if (v != null) add(u + 'r' + (r.b || key), u, r.ok ? 'yes' : 'no', a[k].t, { key, v, r }); }
    }
    return [...m.values()].sort((x, y) => x.t - y.t);
  };

  S.dump = () => ({ app: 'magyar-gemara', v: 1, at: new Date().toISOString(), users: S.users, layers: JSON.parse(JSON.stringify(S.L, (k, v) => (v && typeof v === 'object' && typeof v.t === 'number' && 'v' in v && v.s ? { v: v.v, t: v.t } : v))) });
  // only: take this person's work alone (when working together everybody uploads his own)
  S.merge = function (d, only) {
    if (!d || d.app !== 'magyar-gemara' || typeof d.layers !== 'object') throw new Error('file');
    let n = 0;
    if (!only) S.meta('users', { ...(d.users || {}), ...S.users });
    for (const u in d.layers) if (!only || u === only) for (const part in d.layers[u]) for (const key in d.layers[u][part]) {
      const x = d.layers[u][part][key], o = rec(u, part, key);
      if (x && typeof x.t === 'number' && (!o || x.t > o.t)) { ((S.L[u] = S.L[u] || {})[part] = S.L[u][part] || {})[key] = { v: x.v, t: x.t }; if (u === S.me) out.set(part + '|' + key, 1); keep(u, part); n++; S.rev++; S.partRev[part] = (S.partRev[part] || 0) + 1; }
    }
    undo = []; redo = []; return n;
  };
  root.Store = S;
})(window);
