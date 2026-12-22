/* Litvish transliteration in Hungarian letters, from a vocalised Hebrew/Aramaic word.
   Avraham's rules: kamec = o, cholem = o, patach = á, cere = e (cere + jod = éj, at the end of a word é: lifné), szegol = e, chirik = i,
   suruk/kubuc = u, tav without dages = sz, szamech/szin = sz, sin = s, cadi = c, chet/chaf = ch, sva at the start = e,
   doubtful sva inside a word = silent (omrim) and marked. Names get a capital (list in data/names.json). */
(function (root) {
  'use strict';
  const M = { sva: '\u05b0', hseg: '\u05b1', hpat: '\u05b2', hkam: '\u05b3', chirik: '\u05b4', cere: '\u05b5', szegol: '\u05b6', patach: '\u05b7', kamec: '\u05b8', cholem: '\u05b9', cholem2: '\u05ba', kubuc: '\u05bb', dages: '\u05bc', sin: '\u05c1', szin: '\u05c2', kamecK: '\u05c7' };
  const CONS = { 'א': '', 'ב': 'v', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'ch', 'ט': 't', 'י': 'j', 'כ': 'ch', 'ך': 'ch', 'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n', 'ן': 'n', 'ס': 'sz', 'ע': '', 'פ': 'f', 'ף': 'f', 'צ': 'c', 'ץ': 'c', 'ק': 'k', 'ר': 'r', 'ש': 's', 'ת': 'sz' };
  const HARD = { 'ב': 'b', 'כ': 'k', 'ך': 'k', 'פ': 'p', 'ף': 'p', 'ת': 't' };
  const VOW = { [M.patach]: 'á', [M.hpat]: 'á', [M.kamec]: 'o', [M.kamecK]: 'o', [M.hkam]: 'o', [M.cholem]: 'o', [M.cholem2]: 'o', [M.kubuc]: 'u', [M.chirik]: 'i', [M.cere]: 'e', [M.szegol]: 'e', [M.hseg]: 'e' };
  const LONG = new Set([M.kamec, M.cholem, M.cholem2, M.cere]);
  const isL = (c) => c >= '\u05d0' && c <= '\u05ea';
  const isM = (c) => c >= '\u05b0' && c <= '\u05c7' && c !== '\u05be' && c !== '\u05c0' && c !== '\u05c3' && c !== '\u05c6';
  const norm = (w) => w.normalize('NFC');

  // [{c: letter, m: Set of marks}], other signs (brackets, ') are kept apart
  function letters(w) {
    const out = [];
    for (const c of norm(w)) {
      if (isL(c)) out.push({ c, m: new Set() });
      else if (isM(c) && out.length) out[out.length - 1].m.add(c);
    }
    return out;
  }
  const vowelOf = (l) => { for (const x of l.m) if (VOW[x]) return x; return null; };
  const voiced = (l) => !!l && (!!vowelOf(l) || l.m.has(M.sva));

  // returns {t: transliteration, q: [doubts]}
  function auto(word, names) {
    const L = letters(word), n = L.length, q = [], r = [];
    let prev = null, prevNach = false, long = false;
    for (let i = 0; i < n; i++) {
      const { c, m } = L[i], last = i === n - 1, d = m.has(M.dages), v = vowelOf(L[i]), sv = m.has(M.sva), bare = !v && !sv, before = L[i - 1];
      if (c === 'ו' && d && bare && !voiced(before)) { r.push('u'); prev = 'u'; long = true; prevNach = false; continue; }
      if (c === 'ו' && (v === M.cholem || v === M.cholem2) && i > 0 && !voiced(before)) { r.push('o'); prev = 'o'; long = true; prevNach = false; continue; }
      if (c === 'י' && bare && !d && i > 0) {
        const pv = vowelOf(before);
        if (pv === M.chirik) { long = true; continue; }
        if (pv === M.cere) { r[r.length - 1] = r[r.length - 1].replace(/e$/, last ? 'é' : 'éj'); continue; }
        if (pv === M.szegol) continue;
        if (pv === M.kamec && i === n - 2 && L[i + 1].c === 'ו' && !vowelOf(L[i + 1])) continue;
      }
      let k = CONS[c];
      if (c === 'ש' && m.has(M.szin)) k = 'sz';
      if (d && HARD[c]) k = HARD[c];
      if (c === 'ה' && last && !d && bare) k = '';
      if (last && v === M.patach && i > 0 && (c === 'ח' || c === 'ע' || (c === 'ה' && d)) && prev && prev !== 'á') { r.push('a' + k); continue; }
      if (v === M.chirik && (m.has(M.patach) || m.has(M.kamec))) { r.push(k + 'áji'); prev = 'i'; long = true; prevNach = false; continue; }   // Jerusolájim
      if (v) { r.push(k + VOW[v]); prev = VOW[v]; long = LONG.has(v); prevNach = false; continue; }
      if (sv && !last) {
        let na = false;
        if (i === 0) na = true;
        else if (d && (!HARD[c] && c !== 'ג' && c !== 'ד')) na = true;
        else if (d && !prevNach && prev) na = true;
        else if (prevNach) na = true;
        else if (L[i + 1].c === c) na = true;
        else if (long) q.push('sva');
        r.push(k + (na ? 'e' : '')); prevNach = !na; if (na) { prev = 'e'; long = false; }
        continue;
      }
      r.push(k);
    }
    if (/['׳"״]/.test(word)) q.push('rov');
    let t = r.join('');
    const key = word.replace(/[()\[\]]/g, '');
    if (names && key in names) { const p = L.slice(0, names[key]).length, a = r.slice(0, p).join('').length; t = t.slice(0, a) + t.charAt(a).toUpperCase() + t.slice(a + 1); }
    return { t, q };
  }

  const api = { M, letters, auto, norm, isLetter: isL, isMark: isM, vowelOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Translit = api;
})(this);
