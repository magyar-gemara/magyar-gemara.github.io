/** @OnlyCurrentDoc */
/*
 * Magyar Gemara – a közös munka helye.
 * Az appban írt munkát ebbe a Google-táblázatba teszi. Csak ehhez az egy táblázathoz fér hozzá, máshoz a Drive-ban nem.
 *
 * Telepítés: Bővítmények > Apps Script, ezt bemásolni, menteni, majd
 *   Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone > Deploy.
 *
 * Az első belépéshez a program egyszer használható kódot ír a táblázat első lapjára (A3).
 * Elfelejtett saját jelszó: fent az "ujJelszo" függvényt kiválasztani, és Run; új kód kerül az A3-ba.
 *
 * A táblázatban minden változás egy új sor, régi sort soha nem ír át és nem töröl:
 *   mikor | ki | hol (oldal) | mi (melyik szó, buborék, megjegyzés) | idő | érték
 */
var OWNER = 'avraham';
var ALIAS = { 'אברהם': OWNER, 'abraham': OWNER, 'avrohom': OWNER, 'avrohem': OWNER };
var HEAD = ['mikor', 'ki', 'hol', 'mi', 'idő', 'érték'];
var TITLES = { 'rules': 'Szabályok', 'bavli/taanit': 'Taanit' };
var MAX_ROWS = 6000, MAX_BOOKS = 80;
var PART = /^(rules|[a-z]+\/[a-z0-9_-]{1,40}\/\d{1,3}[ab])$/, KEY = /^[a-z]\.[^\u0000-\u001f]{1,200}$/, BOOK = /^(rules|[a-z]+\/[a-z0-9_-]{1,40})$/;

function doGet() { return out_({ ok: true, app: 'magyar-gemara' }); }

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: 'json' }); }
  try { return out_(act_(d)); } catch (x) { var m = String((x && x.message) || x); return out_({ ok: false, error: m === 'busy' ? 'busy' : 'server', info: m.slice(0, 200) }); }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function props_() { return PropertiesService.getScriptProperties(); }
function users_() { return JSON.parse(props_().getProperty('users') || '{}'); }
function saveUsers_(us) { props_().setProperty('users', JSON.stringify(us)); }
function names_(us) { var o = {}; Object.keys(us).forEach(function (id) { o[id] = { n: us[id].n }; if (us[id].off) o[id].off = 1; }); return o; }
function locked_(f) { var l = LockService.getScriptLock(); if (!l.tryLock(25000)) throw new Error('busy'); try { return f(); } finally { l.releaseLock(); } }

function act_(d) {
  if (d.a === 'hello') return { ok: true, first: needFirst_() };
  if (d.a === 'first') return first_(d);
  if (d.a === 'login') return login_(d);
  var u = who_(d.tok);
  if (!u) return { ok: false, error: 'token' };
  if (d.a === 'sync') return sync_(d, u);
  if (d.a === 'user') return user_(d, u);
  if (d.a === 'logout') { props_().deleteProperty('k:' + sha_(String(d.tok))); return { ok: true }; }
  return { ok: false, error: 'action' };
}

// ---------- belépés ----------
function sha_(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function hash_(pw, salt) { var h = salt + '|' + pw; for (var i = 0; i < 200; i++) h = sha_(h + salt); return h; }
function pass_(u, pw) { u.s = Utilities.getUuid(); u.h = hash_(String(pw), u.s); return u; }
function id_(name) { var s = String(name || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9\u05d0-\u05ea]/g, '').slice(0, 30); return ALIAS[s] || s; }
function tooMany_(k, add) { var c = CacheService.getScriptCache(), n = Number(c.get('f:' + k) || 0); if (add) c.put('f:' + k, String(n + 1), 600); return n >= 8; }

function enter_(id, us) {
  var tok = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props_().setProperty('k:' + sha_(tok), JSON.stringify({ u: id, at: Date.now() }));
  return { ok: true, tok: tok, me: id, users: names_(us), now: Date.now() };
}
function who_(tok) {
  var s = tok && props_().getProperty('k:' + sha_(String(tok)));
  if (!s) return null;
  var id = JSON.parse(s).u, u = users_()[id];
  return u && u.h && !u.off ? { id: id, o: id === OWNER } : null;
}
function drop_(id, but) {
  var p = props_(), all = p.getProperties(), keep = but ? 'k:' + sha_(String(but)) : '';
  Object.keys(all).forEach(function (k) { if (k.slice(0, 2) === 'k:' && k !== keep && JSON.parse(all[k]).u === id) p.deleteProperty(k); });
}
// amíg nincs Avrahamnak jelszava: egyszer használható kód a táblázatba, amit csak ő lát
function needFirst_() {
  var us = users_(); if (us[OWNER] && us[OWNER].h) return false;
  if (!props_().getProperty('code')) locked_(function () {
    if (props_().getProperty('code')) return;
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8), c = '';
    for (var i = 0; i < 10; i++) c += abc.charAt((b[i] + 256) % 32);
    props_().setProperty('code', c); note_('Az első belépés kódja: ' + c.slice(0, 5) + '-' + c.slice(5));
  });
  return true;
}
function note_(t) { SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].getRange(3, 1).setValue(t); }
function first_(d) {
  if (tooMany_('first')) return { ok: false, error: 'wait' };
  return locked_(function () {
    var us = users_();
    if (us[OWNER] && us[OWNER].h) return { ok: false, error: 'done' };
    var code = props_().getProperty('code');
    if (!code || String(d.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '') !== code) { tooMany_('first', true); return { ok: false, error: 'code' }; }
    if (String(d.pw || '').length < 6) return { ok: false, error: 'short' };
    us[OWNER] = pass_({ n: 'Avraham' }, d.pw); saveUsers_(us); drop_(OWNER); props_().deleteProperty('code'); note_('');
    return enter_(OWNER, us);
  });
}
function login_(d) {
  var us = users_(), id = id_(d.name), u = us[id];
  if (tooMany_(id)) return { ok: false, error: 'wait' };
  if (!u || !u.h || u.off || hash_(String(d.pw || ''), u.s) !== u.h) { tooMany_(id, true); return { ok: false, error: 'bad' }; }
  CacheService.getScriptCache().remove('f:' + id);
  return enter_(id, us);
}
// Avraham vesz fel és tilt le segítőt; a jelszavát mindenki maga is cserélheti
function user_(d, u) {
  return locked_(function () {
    var us = users_(), id = String(d.id || ''), self = id === u.id;
    if (d.what === 'add') {
      if (!u.o) return { ok: false, error: 'owner' };
      id = id_(d.name);
      if (!id || us[id]) return { ok: false, error: 'name' };
      if (String(d.pw || '').length < 6) return { ok: false, error: 'short' };
      us[id] = pass_({ n: String(d.name).trim().slice(0, 30) }, d.pw);
    } else {
      if (!us[id] || (!u.o && !self)) return { ok: false, error: 'owner' };
      if (d.what === 'pw') {
        if (self && hash_(String(d.old || ''), us[id].s) !== us[id].h) return { ok: false, error: 'bad' };
        if (String(d.pw || '').length < 6) return { ok: false, error: 'short' };
        pass_(us[id], d.pw); drop_(id, self ? d.tok : '');
      } else if (d.what === 'off' && u.o && !self) { us[id].off = 1; drop_(id); }
      else if (d.what === 'on' && u.o) delete us[id].off;
      else return { ok: false, error: 'action' };
    }
    saveUsers_(us); return { ok: true, users: names_(us) };
  });
}
/** Ha Avraham elfelejtette a jelszavát: ezt futtatni; az új belépő kód a táblázat első lapján, az A3-ban lesz. */
function ujJelszo() { var us = users_(); if (us[OWNER]) { delete us[OWNER].h; saveUsers_(us); drop_(OWNER); } props_().deleteProperty('code'); CacheService.getScriptCache().remove('f:first'); needFirst_(); }

// ---------- a munka ----------
// kérés: books {név: {e, n}} = meddig van meg nála; out [[hol, mi, idő, érték], ...] = az ő új változásai
// válasz: books {név: {e, n, rows [[ki, hol, mi, idő, érték], ...]}} = amit még nem látott; more = kérjen még
function sync_(d, u) {
  var by = {}, bad = [], marks = d.books || {}, names = Object.keys(marks).filter(function (n) { return BOOK.test(n); });
  (d.out || []).slice(0, 5000).forEach(function (x, i) {
    if (!x || !PART.test(x[0]) || !KEY.test(x[1]) || !(x[2] > 0) || typeof x[3] !== 'string' || x[3].length > 45000) { bad.push(i); return; }
    var b = x[0] === 'rules' ? 'rules' : x[0].split('/').slice(0, 2).join('/'); (by[b] = by[b] || []).push(x); if (names.indexOf(b) < 0) names.push(b);
  });
  var res = { ok: true, books: {}, more: false, bad: bad }, writes = Object.keys(by).length > 0;
  function go() {
    names.slice(0, 20).forEach(function (n) {
      var m = marks[n] || {}, st = state_(n), want = st && (m.e !== st.e || (Number(m.n) || 0) < st.n);
      if ((want || by[n]) && !open_(st)) st = null;                 // valaki letörölte a lapot: új lap, új jel, az eszközök újra feltöltenek
      if (!st && by[n]) st = make_(n);
      if (!st) { res.books[n] = { e: '', n: 0, rows: [] }; return; }
      var from = m.e === st.e ? Math.min(Number(m.n) || 0, st.n) : 0, rows = read_(st, from, Math.min(MAX_ROWS, st.n - from)), to = from + rows.length, full = to >= st.n;
      if (by[n]) { write_(st, n, u.id, by[n]); if (full) to = st.n; }
      if (!full) res.more = true;
      res.books[n] = { e: st.e, n: to, rows: rows };
    });
  }
  if (writes) locked_(go); else go();
  res.users = names_(users_()); res.now = Date.now();
  return res;
}
function state_(name) { var s = props_().getProperty('b:' + name); return s ? JSON.parse(s) : null; }
function open_(st) {
  if (!st) return null;
  var l = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  for (var i = 0; i < l.length; i++) if (String(l[i].getSheetId()) === st.id) return (st.sh = l[i]);
  return null;
}
function make_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), base = TITLES[name] || name.replace(/\//g, ' '), t = base, i = 2;
  if (ss.getSheets().length > MAX_BOOKS) throw new Error('books');
  while (ss.getSheetByName(t)) t = base + ' ' + i++;
  var sh = ss.insertSheet(t);
  if (sh.getMaxColumns() > 6) sh.deleteColumns(7, sh.getMaxColumns() - 6);
  sh.getRange(1, 1, 1, 6).setValues([HEAD]).setFontWeight('bold'); sh.setFrozenRows(1);
  sh.protect().setDescription('Ezt az app írja, kézzel ne változtasd').setWarningOnly(true);
  var st = { e: Utilities.getUuid().slice(0, 8), n: 0, id: String(sh.getSheetId()) };
  props_().setProperty('b:' + name, JSON.stringify(st)); st.sh = sh; return st;
}
function read_(st, from, count) {
  if (count <= 0) return [];
  return st.sh.getRange(from + 2, 2, count, 5).getValues().map(function (r) { return [String(r[0]), String(r[1]), String(r[2]), Number(r[3]), String(r[4])]; });
}
function write_(st, name, id, list) {
  var sh = st.sh, row = st.n + 2, now = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd HH:mm:ss'), short = row + list.length - 1 - sh.getMaxRows();
  if (short > 0) sh.insertRowsAfter(sh.getMaxRows(), short + 2000);
  sh.getRange(row, 1, list.length, 6).setNumberFormat('@').setValues(list.map(function (x) { return [now, id, x[0], x[1], String(x[2]), x[3]]; }));
  SpreadsheetApp.flush();
  st.n += list.length; props_().setProperty('b:' + name, JSON.stringify({ e: st.e, n: st.n, id: st.id }));
}
