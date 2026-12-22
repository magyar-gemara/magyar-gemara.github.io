/* Uploading and downloading. Everything is saved on the device first; when there is internet, the own new records go to the
   common sheet in Avraham's Drive and what the others wrote comes down. Without a server address (the trial) it does nothing. */
(function (root) {
  'use strict';
  const Y = { url: '', on: false, state: 'idle', last: 0, sess: null, info: '' };
  let busy = false, again = false, timer = null, pause = 0;
  const subs = []; Y.listen = (f) => subs.push(f); const tell = (what, x) => subs.forEach((f) => f(what, x));
  const set = (s) => { Y.state = s; tell('state'); };

  // the server answers with JSON; a page of Google's own (too many calls, no permission) is a server problem, no answer is a net problem
  async function call(body, ms) {
    const c = new AbortController(), k = setTimeout(() => c.abort(), ms || 60000); let r, s;
    try { r = await fetch(Y.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }); s = await r.text(); } catch (e) { throw Object.assign(new Error('net'), { net: true }); } finally { clearTimeout(k); }
    try { return JSON.parse(s); } catch (e) { throw new Error('google ' + r.status); }
  }
  const clock = (r, t0) => { if (!r.now) return; const d = r.now + (Date.now() - t0) / 2 - Date.now(); Store.skew = Math.abs(d) > 5000 ? Math.round(d) : 0; };

  Y.start = function (conf) {
    Y.url = (conf && conf.url) || ''; Y.on = !!Y.url; if (!Y.on) return; Y.sess = Store.sess || null; Y.books = ['rules', 'bavli/' + Page.text.id];
    Store.on((w) => { if (w === 'saved' && Store.outCount()) soon(2500); });
    addEventListener('online', () => { pause = 0; soon(300); }); addEventListener('offline', () => { if (Y.sess) set('off'); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - Y.last > 15000) soon(200); if (document.hidden && Store.outCount()) soon(0); });
    if (Y.sess) soon(100);
  };
  function soon(ms) { if (!Y.on || !Y.sess) return; if (busy) { again = true; return; } if (pause) return; clearTimeout(timer); timer = setTimeout(Y.run, ms); }

  // up and down until nothing is left; true when everything went through
  Y.run = async function () {
    clearTimeout(timer); if (!Y.on || !Y.sess) return false; if (busy) { again = true; return false; } busy = true; again = false; pause = 0; let ok = false; set('busy');
    try {
      for (let i = 0; i < 400; i++) {
        const out = Store.unsent(1500), books = {}, t0 = Date.now(), hit = new Set(), tok = Y.sess.tok; Y.books.forEach((b) => { books[b] = Store.marks[b] || { e: '', n: 0 }; });
        const r = await call({ a: 'sync', tok, books, out }); if (!Y.sess || Y.sess.tok !== tok) return false;
        if (!r.ok) { if (r.error === 'token') { Y.leave(); tell('login', 'gone'); return false; } throw new Error(r.error + ' ' + (r.info || '')); }
        clock(r, t0); if (r.bad && r.bad.length) console.warn('never accepted', r.bad.map((k) => out[k]));
        for (const b in r.books) { const n = r.books[b], m = Store.marks[b]; if (m && m.e && m.e !== n.e) Store.unsend(b); Store.pull(n.rows).forEach((p) => hit.add(p)); Store.marks[b] = { e: n.e, n: n.n }; }
        Store.sent(out); Store.keepMarks(); if (r.users && JSON.stringify(r.users) !== JSON.stringify(Store.users)) { Store.meta('users', r.users); tell('users'); }
        if (hit.size) tell('data', hit); set('busy');
        if (!r.more && !Store.outCount()) break;
      }
      Y.last = Date.now(); Y.info = ''; pause = 0; ok = true; set('ok');
    } catch (e) { Y.info = e.message; pause = Math.min(300, (Y.fails = (Y.fails || 0) + 1) * 15); set(e.net ? 'off' : 'err'); if (!e.net) console.warn('sync', e.message); }
    finally { busy = false; }
    if (ok) Y.fails = 0; clearTimeout(timer); if (!Y.sess) return ok;
    if (ok) timer = setTimeout(tick, again ? 1500 : 60000); else timer = setTimeout(() => { pause = 0; tick(); }, pause * 1000);
    return ok;
  };
  const tick = () => { if (document.hidden && !Store.outCount()) { timer = setTimeout(tick, 60000); return; } Y.run(); };

  async function enter(body) {
    const t0 = Date.now(), r = await call(body, 45000); if (!r.ok) return r; clock(r, t0);
    Y.sess = { tok: r.tok, me: r.me }; Store.meta('sess', Y.sess); Store.meta('users', r.users); Store.switchTo(r.me); Y.last = 0; pause = 0; Y.fails = 0; return r;
  }
  Y.login = (name, pw) => enter({ a: 'login', name, pw });
  Y.hello = () => call({ a: 'hello' }, 30000);
  Y.first = (code, pw) => enter({ a: 'first', code, pw });
  Y.leave = () => { Y.sess = null; Store.meta('sess', null); clearTimeout(timer); };
  Y.logout = async () => { const tok = Y.sess && Y.sess.tok; Y.leave(); if (tok) call({ a: 'logout', tok }, 15000).catch(() => {}); };
  Y.user = async (x) => { const r = await call({ a: 'user', tok: Y.sess.tok, ...x }, 45000); if (r.ok) { Store.meta('users', r.users); tell('users'); } else if (r.error === 'token') { Y.leave(); tell('login', 'gone'); } return r; };
  root.Sync = Y;
})(window);
