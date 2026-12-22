/* Hungarian spelling, on the device itself. Runs as a worker; made for text typed without accents:
   esot -> esőt is sure, meg / még is a choice. Dictionary: Magyar Ispell, engine: Hunspell. */
'use strict';
const ACC = { a: 'aá', e: 'eé', i: 'ií', o: 'oóöő', 'ö': 'öő', u: 'uúüű', 'ü': 'üű' };
let spell, suggest; const freq = new Map(), seen = new Map(); let own = new Set();
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
// every way to put accents on the word, fewest changes first
function variants(w) {
  let out = [w], at = [0], n = 0;
  for (let ch = 1; ch <= 7 && at.length && out.length < 4000; ch++) {
    const next = [], pos = [];
    for (let k = 0; k < at.length; k++) {
      const s = out[n + k];
      for (let i = at[k]; i < s.length; i++) { const a = ACC[s[i]]; if (a) for (const c of a.slice(1)) { next.push(s.slice(0, i) + c + s.slice(i + 1)); pos.push(i + 1); } }
      if (out.length + next.length > 4000) break;
    }
    n = out.length; out = out.concat(next); at = pos;
  }
  return out;
}
const SUF = /^-?(?:[aáeéioóöőuúüű]?(?:t|k|n|m|d|s|i|nak|nek|kal|kel|val|vel|[bcdfghjklmnprstvz]+[ae]l|ban|ben|ba|be|ból|ből|ra|re|ról|ről|tól|től|hoz|hez|höz|nál|nél|ig|ért|ként|kor|okat|eket|ok|ek|ák|ét|át|ja|je|jét|ját|nk|unk|ünk)|[aáeé])$/;
const known = (l) => { if (own.has(l)) return true; for (let n = l.length - 1; n >= 3; n--) if ((own.has(l.slice(0, n)) || own.has(l.slice(0, n).replace(/á$/, 'a').replace(/é$/, 'e'))) && SUF.test(l.slice(n))) return true; return false; };
// {ok} | {alt: [...], sure} : the word is wrong | {alt, soft} : the word exists, but with accents it is another word
function one(w) {
  if (seen.has(w)) return seen.get(w);
  const l = w.toLowerCase(), big = l !== w, put = (x) => (big ? cap(x) : x), f = (x) => freq.get(x) ?? 999; let r;
  if (l.length < 2 || known(l) || /[A-ZÁÉÍÓÖŐÚÜŰ]{2}/.test(w)) r = { ok: 1 };
  else {
    const good = variants(l).filter((x) => x !== l && spell(x)).sort((a, b) => f(a) - f(b)), fine = spell(w) || spell(l);
    if (fine) { const alt = good.filter((x) => f(x) <= f(l) + 10 && f(x) < 999).slice(0, 3); r = alt.length ? { alt: alt.map(put), soft: 1, better: f(alt[0]) < f(l) } : { ok: 1 }; }
    else if (good.length) { const top = good.slice(0, 4); r = { alt: top.map(put), sure: top.length === 1 || (f(top[0]) < 999 && f(top[1]) - f(top[0]) >= 15) }; }
    else r = { alt: suggest(w).filter((x) => !/\s/.test(x)).slice(0, 4), sure: false };
  }
  seen.set(w, r); return r;
}
const ready = (async () => {
  importScripts('../spell/hunspell.js');
  const get = (f, k) => fetch('../spell/' + f).then((r) => { if (!r.ok) throw new Error(f); return r[k](); });
  const [aff, dic, fr] = await Promise.all([get('hu.aff.txt', 'arrayBuffer'), get('hu.dic.txt', 'arrayBuffer'), get('hu.freq.txt', 'text')]);
  const m = Module({}), x = await new Promise((ok) => { if (m.then) m.then((y) => { delete y.then; ok({ y }); }); else ok({ y: m }); }).then((o) => o.y);
  x.FS.writeFile('/hu.aff', new Uint8Array(aff)); x.FS.writeFile('/hu.dic', new Uint8Array(dic));
  const h = x.cwrap('Hunspell_create', 'number', ['string', 'string'])('/hu.aff', '/hu.dic'), sp = x.cwrap('Hunspell_spell', 'number', ['number', 'string']), su = x.cwrap('Hunspell_suggest', 'number', ['number', 'number', 'string']), fl = x.cwrap('Hunspell_free_list', null, ['number', 'number', 'number']);
  spell = (w) => sp(h, w) !== 0;
  suggest = (w) => { const p = x._malloc(4), n = su(h, p, w), a = x.getValue(p, '*'), out = []; for (let i = 0; i < n; i++) out.push(x.UTF8ToString(x.getValue(a + i * 4, '*'))); if (n) fl(h, p, n); x._free(p); return out; };
  fr.split('\n').forEach((s) => { const a = s.split(' '), c = +a[0]; for (let i = 1; i < a.length; i++) freq.set(a[i], c); });
})();
onmessage = async (e) => {
  const d = e.data;
  try { await ready; } catch (x) { postMessage({ fail: String(x && x.message || x) }); return; }
  if (d.own) { own = new Set(d.own.map((w) => w.toLowerCase())); seen.clear(); }
  if (d.words) { const r = {}; d.words.forEach((w) => { r[w] = one(w); }); postMessage({ id: d.id, r }); }
};
