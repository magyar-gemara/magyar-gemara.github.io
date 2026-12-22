# How this is built (notes for whoever works on it next)

The root of the repository is the finished app: plain HTML, CSS and JavaScript, no build step. `dev/` holds the sources that
made its data, the tests and the Google side. The page never reads `dev/`.

**Working folder.** `mkdir work && cp -r <repo>/dev/{tools,data,server} work/ && mkdir work/app`, then copy everything else from the
root into `work/app` (not `dev`, `README.md`, `.git`), put `'mg-dev'` back as `V` in `work/app/sw.js` and `{"url":""}` into
`work/app/data/server.json`; `dev/README.md` becomes `work/dev-README.md`, the root `README.md` becomes `work/README.md`.

**Release.** `python3 tools/release.py <repo folder>`, then commit and push to `main`. The service worker's version is a hash of the
files, so devices notice the new version, download it whole and offer "Frissites".

**Tests.** `node tools/test_translit.js`; `python3 tools/test_app.py` (editor, trial mode without a server);
`python3 tools/test_sync.py` (three devices against `tools/fake_google.js`, which runs the real `server/Code.gs`).

**Parts.** `js/translit.js` Litvish transliteration in Hungarian letters; `js/store.js` layers per person, newest wins per key, only the
owner's layer is final; `js/page.js` words, units, rows, A4 sheets; `js/vilna.js` the Vilna page and its marks; `js/sync.js` up and
down; `js/speller.js` Hungarian spelling (worker); `js/app.js` the editor; `js/i18n.js` Hungarian and Hebrew words.
The keys of the records are explained at the top of `js/store.js`.

**Google side.** `server/Code.gs` is bound to one spreadsheet in the owner's Drive (`@OnlyCurrentDoc`), deployed as a web app
(execute as: me, access: anyone). Every change is a new row, nothing is overwritten. After a change of the code: Deploy > Manage
deployments > edit > New version, so the address in `server/url.txt` stays the same.

**Data.** `tools/ocr.py`, `build_text.py`, `build_names.py`, `build_start.py`, `align_all.py`, `finish.py`, `build_vilna.py`, in this order.

**Decisions that must hold.** kamec and cholem = o, patach = a with accent, cere = e, cere + jod = "ej" but at the end of a word "e" with
accent, tav without dages = sz, sva at the start of a word = e, doubtful sva inside a word is silent and marked. A corrected word is corrected
everywhere. Translations are offered forward only and marked until accepted. A decision stays in force during an appeal. The two credit lines
stay at the foot of every sheet.
