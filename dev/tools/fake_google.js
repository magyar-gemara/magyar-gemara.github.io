// Runs server/Code.gs on this machine with stand-ins for Google's services, so the whole way can be tested.
// node tools/fake_google.js <port> ; control: GET /_/rows, /_/drop?name=, /_/fail?n=, /_/slow?ms=, /_/pw
const http = require('http'), fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const port = +process.argv[2] || 8790, props = new Map(), cache = new Map(); let sheets = null, sid = 1, fail = 0, slow = 0, calls = 0; const echo = new Map(), log = [];
class Sheet {
  constructor(n) { this.n = n; this.id = sid++; this.rows = 1000; this.cols = 26; this.v = []; }
  getSheetId() { return this.id; } getName() { return this.n; } getMaxRows() { return this.rows; } getMaxColumns() { return this.cols; }
  deleteColumns(a, k) { this.cols -= k; } insertRowsAfter(a, k) { this.rows += k; } setFrozenRows() {} protect() { return { setDescription() { return this; }, setWarningOnly() {} }; }
  getRange(r, c, h = 1, w = 1) {
    const S = this; if (r + h - 1 > S.rows || c + w - 1 > S.cols) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    return { setNumberFormat() { return this; }, setFontWeight() { return this; },
      setValue(x) { return this.setValues([[x]]); },
      setValues(a) { if (a.length !== h || a[0].length !== w) throw new Error('size'); a.forEach((x, i) => { const row = (S.v[r - 1 + i] = S.v[r - 1 + i] || []); x.forEach((y, j) => { if (typeof y === 'string' && y.length > 50000) throw new Error('cell'); row[c - 1 + j] = y; }); }); return this; },
      getValues() { return Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (S.v[r - 1 + i] || [])[c - 1 + j] ?? '')); } };
  }
}
const g = {
  console, JSON, Date, Math, Object, String, Number,
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => sheets.slice(), getSheetByName: (n) => sheets.find((s) => s.n === n) || null, insertSheet: (n) => { const s = new Sheet(n); sheets.push(s); return s; } }), flush() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty(k, v) { v = String(v); if (v.length > 9000) throw new Error('Argument too large: value'); props.set(k, v); return this; }, deleteProperty(k) { props.delete(k); }, getProperties: () => Object.fromEntries(props) }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => [...new Int8Array(crypto.createHash('sha256').update(s, 'utf8').digest())], base64Encode: (b) => Buffer.from(Int8Array.from(b)).toString('base64'), getUuid: () => crypto.randomUUID(), formatDate: (d) => d.toISOString().slice(0, 19).replace('T', ' ') },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) }
};
sheets = [new Sheet('Lap1')]; vm.createContext(g); vm.runInContext(fs.readFileSync(path.join(__dirname, '../server/Code.gs'), 'utf8'), g);
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), J = (o) => { r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); r.end(JSON.stringify(o)); };
  if (u.pathname === '/_/rows') return J(sheets.slice(1).map((s) => ({ n: s.n, rows: s.v.length - 1, last: s.v.slice(1).slice(-(+u.searchParams.get('k') || 5)) })));
  if (u.pathname === '/_/drop') { sheets = sheets.filter((s) => s.n !== u.searchParams.get('name')); return J(1); }
  if (u.pathname === '/_/fail') { fail = +u.searchParams.get('n'); return J(1); }
  if (u.pathname === '/_/slow') { slow = +u.searchParams.get('ms'); return J(1); }
  if (u.pathname === '/_/calls') return J({ calls, log: log.slice(-8) });
  if (u.pathname === '/_/note') return J((sheets[0].v[2] || [''])[0]);
  if (u.pathname === '/_/pw') { g.ujJelszo(); return J(1); }
  if (u.pathname === '/echo') { const t = echo.get(u.searchParams.get('id')); r.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return r.end(t); }
  if (q.method === 'POST' && u.pathname === '/exec') {
    let b = []; q.on('data', (c) => b.push(c)); q.on('end', () => setTimeout(() => {
      calls++; const text = Buffer.concat(b).toString('utf8');
      if (fail > 0) { fail--; r.writeHead(200, { 'content-type': 'text/html', 'access-control-allow-origin': '*' }); return r.end('<!DOCTYPE html><title>Error</title>Service invoked too many times'); }
      const o = g.doPost({ postData: { contents: text } }).t, id = crypto.randomUUID(); echo.set(id, o); if (echo.size > 50) echo.delete(echo.keys().next().value);
      try { const d = JSON.parse(text); log.push(d.a + ' out:' + (d.out || []).length + ' -> ' + o.length); } catch (e) { /* only a log */ }
      r.writeHead(302, { location: `http://127.0.0.1:${port}/echo?id=${id}`, 'access-control-allow-origin': '*' }); r.end();   // Google answers with a redirect too
    }, slow)); return;
  }
  r.writeHead(404); r.end();
}).listen(port, '127.0.0.1', () => console.log('ready'));
