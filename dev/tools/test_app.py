# the rules that must never break
import sys,json; sys.path.insert(0,'tools')
from shot import T
t=T(1366,768); t.open(); g=t.g; ev=g.evaluate; ok=0
def eq(n,a,b):
    global ok
    if a==b: ok+=1
    else: print('HIBA',n,'\n   kapott:',a,'\n   vart:  ',b)
W=lambda i:f'.w[data-w="{i}"]'; U=lambda i:f'.u[data-i="{i}"] .hu'; hu=lambda i:ev(f"(document.querySelector('.u[data-i=\"{i}\"] .hu')||{{}}).innerText??null"); act=lambda a:(g.click(f'#dock [data-act={a}]'),g.wait_for_timeout(60))
exp='meéjmoszáj mázkirin gevurosz gesomim rabbi Eliezer omer mijom tov horison sel chág rabbi Jehosua omer mijom tov hoácháron sel chág omár lo rabbi Jehosua hoil veéjn hágesomim elo szimán kelolo bechog lomo hu mázkir omár lo rabbi Eliezer áf áni lo omárti lisol elo leházkir másiv horuach umorid hágesem beonoszo omár lo im ken leolom jehe mázkir'
eq('elso misna atirasa',ev("[...document.querySelectorAll('.w i')].slice(1,58).map(x=>x.textContent).join(' ')"),exp)
eq('buborekok',ev("[...document.querySelectorAll('.e')].length"),6)
eq('sorok tele',ev("[...document.querySelectorAll('.row:not(.last)')].every(r=>{const a=r.getBoundingClientRect(),l=r.lastElementChild.getBoundingClientRect();return Math.abs(a.right-l.right)<2&&r.scrollWidth<=r.clientWidth+1})"),True)
# splitting and joining keep the words
g.click(W(10)); act('split'); eq('levalasztas',[hu(8),hu(10)],['az ünnep első napjától','']); act('joinp'); eq('vissza egybe',[hu(8),hu(10)],['az ünnep első napjától',None])
g.click(W(8)); act('split'); eq('elso szo le',[hu(8),hu(9)],['az ünnep első napjától','']); g.click('#bundo'); eq('visszavonas',hu(9),None)
g.click(W(1)); act('joinn'); eq('forditasok egybe',hu(1),'mikortól említik'); g.click('#bundo'); g.wait_for_timeout(50); eq('ket egyseg vissza',[hu(1),hu(2)],['mikortól','említik'])
# bubble: kind, moving, deleting, empty one vanishes
g.click(W(59)); act('bubble'); g.keyboard.type('Rashi szerint.'); g.keyboard.press('Enter'); g.wait_for_timeout(60); eq('nincs Rashi gomb',ev("document.querySelectorAll('[data-act=nkind]').length"),0)
a=ev("document.querySelector('.e.sel').previousElementSibling.dataset.i"); g.click('#dock [data-act=nmove][data-d="1"]'); g.wait_for_timeout(60); eq('mozgatas',[a,ev("document.querySelector('.e.sel').previousElementSibling.dataset.i")],['59','60']); act('ndel'); eq('torolve',ev("document.querySelectorAll('.e').length"),6)
g.click(W(59)); act('bubble'); g.keyboard.press('Escape'); g.wait_for_timeout(60); eq('ures buborek eltunik',ev("document.querySelectorAll('.e').length"),6)
long_='Ez egy nagyon hosszú magyarázat, amelyben a teljes gondolatmenet benne van. '*7
g.click(W(60)); act('bubble'); g.keyboard.type(long_); g.keyboard.press('Enter'); g.wait_for_timeout(80); eq('hosszu buborek belefer',ev("(()=>{const e=document.querySelector('.e.tall');return !!e&&e.scrollHeight<=e.clientHeight+1})()"),True); act('ndel')
# two helpers and the owner on the same words
def be(u): g.click('#bmenu'); g.click('[data-tab=who]'); g.click(f'[data-act=user][data-u="{u}"]'); g.wait_for_timeout(200)
def write(i,s): g.click(U(i)); g.keyboard.press('Control+A'); g.keyboard.type(s); g.keyboard.press('Tab'); g.keyboard.press('Escape'); g.wait_for_timeout(60)
g.click('#bmenu'); g.click('[data-tab=who]'); g.fill('#newu','Moshe'); g.keyboard.press('Enter'); g.click('#panel [data-act=shut]')
be('moshe'); write(31,'az ünnepen'); eq('segito a sajatjat latja',hu(31),'az ünnepen'); g.click(W(30)); act('split'); be('proba'); eq('masik segito a veglegeset latja',hu(31),'az ünnepkor'); write(31,'szukkoszkor'); g.click(W(31)); eq('latja Mosheet is',ev("document.querySelectorAll('#dock .of').length"),2)
eq('segito nem fogadhat el',ev("document.querySelectorAll('#dock [data-act=yes]').length"),0)
be('avraham'); eq('vegleges valtozatlan',hu(31),'az ünnepkor'); write(31,'az ünnep alatt'); g.click(W(31)); eq('mindket javaslat ott van az enyem mellett',[hu(31),ev("[...document.querySelectorAll('#dock .of .hu')].map(x=>x.innerText)")],['az ünnep alatt',['az ünnepen','szukkoszkor']])
g.click('#dock .of:nth-of-type(2) [data-act=yes]') if False else ev("[...document.querySelectorAll('#dock .of')].find(x=>x.innerText.includes('szukkoszkor')).querySelector('[data-act=yes]').click()"); g.wait_for_timeout(80); eq('elfogadva',hu(31),'szukkoszkor')
eq('a masik meg var',ev("App.groups().length"),2); ev("[...document.querySelectorAll('#dock .of')].find(x=>x.innerText.includes('az ünnepen')).querySelector('[data-act=no]').click()"); g.wait_for_timeout(80); eq('elvetve',[hu(31),ev("App.groups().length")],['szukkoszkor',1])
g.click(W(29)); ev("document.querySelector('#dock [data-act=yes]').click()"); g.wait_for_timeout(80); eq('szetvalasztas elfogadva',[hu(29),hu(30),ev("App.groups().length")],['átok jele','',0]); be('moshe'); eq('Moshe is a veglegeset latja',hu(31),'szukkoszkor'); write(31,'megint mas'); be('avraham'); eq('uj javaslat ujra latszik',ev("App.groups().length"),1)
# only the owner's layer is final
eq('vegleges reteg',ev("Store.final('bavli/taanit/2a','g.31')"),'szukkoszkor')
# rules carry over to other pages
g.click(W(57)); g.fill('#trin','mázkír'); g.keyboard.press('Enter'); g.wait_for_timeout(60); g.click('#bnext'); g.wait_for_timeout(200); n=ev("[...document.querySelectorAll('.w')].filter(w=>w.innerText.includes('mázkír')).length"); m=ev("Page.am['2b'].w.filter(w=>w===Page.am['2a'].w[57]).length"); eq('szabaly mashol is',n,m); eq('van ilyen szo',m>0,True)
# backup -> clean device
g.click('#bmenu'); g.click('[data-tab=save]')
with g.expect_download() as d: g.click('[data-act=backup]')
d.value.save_as('/tmp/mentes.json'); c2=t.b.new_context(viewport=dict(width=1366,height=768)); h=c2.new_page(); h.goto(t.url); h.wait_for_selector('.sheet'); h.click('#bmenu'); h.click('[data-tab=save]'); h.set_input_files('#file','/tmp/mentes.json'); h.wait_for_timeout(500)
eq('masik gepen ugyanaz',h.evaluate("[document.querySelector('.u[data-i=\"31\"] .hu').innerText,App.groups().length,Page.tr(Page.am['2a'].w[57]).t]"),['szukkoszkor',1,'mázkír'])
h.set_input_files('#file',{'name':'x.json','mimeType':'application/json','buffer':b'{"a":1}'}); h.wait_for_timeout(200); eq('rossz fajl',h.evaluate("document.querySelector('#toast').innerText"),'Ez nem a Magyar Gemara mentése.')
# every page of the tractate can be drawn, every sheet has its place on the Vilna page
r=ev("""(()=>{const bad=[];let sheets=0;for(const a of Page.order){const m=Page.model(a),s=Page.sheets(m);sheets+=s.length;const n=m.units.reduce((x,u)=>x+u.w.length,0);if(n!==Page.am[a].w.length)bad.push(a+' szavak');for(const q of s){const h=Vilna.svg(a,q.a,q.b);if(!/hg" d="M/.test(h))bad.push(a+' '+q.a)}}return [sheets,bad]})()"""); print('lapok az egesz traktatusban:',r[0]); eq('minden lap',r[1],[])
# the second round of wishes
g.evaluate("indexedDB.deleteDatabase('x')"); c3=t.b.new_context(viewport=dict(width=700,height=560)); q=c3.new_page(); q.on('pageerror',lambda e:t.err.append('ERR3 '+str(e))); q.goto(t.url); q.wait_for_selector('.sheet'); q.wait_for_timeout(400); e3=q.evaluate; H=lambda i:e3(f"document.querySelector('.u[data-i=\"{i}\"] .hu').innerText"); cl=lambda s:(q.click(s),q.wait_for_timeout(80))
eq('menusor latszik kis ablakban',e3("(document.querySelector('#bmenu').click(),document.querySelector('.tabs').getBoundingClientRect().height>40)"),True); cl('[data-tab=rules]'); eq('mind az ot ful',e3("document.querySelectorAll('.tabs [data-tab]').length"),5); cl('#panel [data-act=shut]')
eq('misnak',e3("Page.mis.map(m=>m.c+'.'+m.n).join(' ')"),'1.1 1.2 1.3 1.4 1.5 2.1 3.1 4.1'); eq('fejlec',e3("document.querySelector('.sh em').innerText"),'Perek 1, Misna 1'); eq('10a',e3("Page.whereText(Page.where('10a',0,999))"),'Perek 1, Misna 2-4'); eq('15a',e3("Page.whereText(Page.where('15a',0,999))"),'Perek 1, Misna 5 · Perek 2, Misna 1')
eq('nevek a forditas soraban',[H(5),H(6),H(13),H(14)],['rabbi','Eliezer','rabbi','Jehosua'])
i=e3("Page.model('2a').units.find(u=>u.i>57&&u.w[0].f===Page.am['2a'].w[21]).i"); eq('ajanlas elore',[H(i),e3(f"document.querySelector('.u[data-i=\"{i}\"]').classList.contains('sg')")],['mondta',True])
eq('nincs elmentve',e3(f"Store.val('bavli/taanit/2a','g.{i}')??null"),None); cl(f'.u[data-i="{i}"] .hu'); q.keyboard.press('Enter'); q.wait_for_timeout(80); eq('Enter elfogadja',e3(f"Store.val('bavli/taanit/2a','g.{i}')"),'mondta'); q.keyboard.press('Escape')
w=e3("(()=>{const m=Page.model('2a').units.filter(u=>!u.k&&u.i>58&&u.w.length===1&&!u.d);for(const u of m){const r=m.filter(x=>x.w[0].f===u.w[0].f);if(r.length>=3)return r.slice(0,3).map(x=>x.i)}})()"); cl(f'.u[data-i="{w[1]}"] .hu'); q.keyboard.type('valami'); q.keyboard.press('Tab'); q.keyboard.press('Escape'); q.wait_for_timeout(80); eq('csak elorefele',[H(w[0]),H(w[1]),H(w[2])],['','valami','valami'])
eq('masik oldalon is',e3("(f=>Page.model('9a').units.filter(u=>u.w.length===1&&u.w[0].f===f).every(u=>u.s==='mondta'))(Page.am['2a'].w[21])"),True)
f=[w[2]]; cl(f'.u[data-i="{w[2]}"] .hu'); q.keyboard.press('Control+A'); q.keyboard.press('Delete'); q.keyboard.press('Tab'); q.keyboard.press('Escape'); q.wait_for_timeout(80); eq('ajanlas torolheto',H(w[2]),'')
eq('szoveg vegi j',e3("['לִפְנֵי','בְּנֵי','מִפְּנֵי','אֵין','מֵאֵימָתַי'].map(x=>Translit.auto(x,{}).t).join(' ')"),'lifné bené mipené éjn meéjmoszáj')
cl('.w[data-w="66"]'); q.fill('#trin','proba'); cl('#dock [data-act=trsave]'); eq('atiras mentes gomb',[e3("document.querySelector('#toast').innerText.startsWith('Elmentve')"),e3("Page.tr(Page.am['2a'].w[66]).t")],[True,'proba'])
# discussion
def who(u): cl('#bmenu'); cl('[data-tab=who]'); cl(f'[data-act=user][data-u="{u}"]'); q.wait_for_timeout(150)
cl('.e[data-n="m1"]'); q.click('#cmin'); q.wait_for_timeout(120); q.keyboard.type('szerintem nem jo'); cl('#dock [data-act=done]'); eq('a Kesz elkuldi',e3("Store.everyones('bavli/taanit/2a','c.').map(x=>x.v.x)"),['szerintem nem jo'])
who('proba'); cl('.e[data-n="m1"]'); eq('szamlalo a menun',e3("document.querySelector('#cnt').innerText"),'1'); cl('#dock [data-act=reply]'); q.keyboard.type('de jo'); q.keyboard.press('Enter'); q.wait_for_timeout(100); eq('segito nem zarhat le',e3("document.querySelectorAll('[data-act=cfinal]').length"),0)
who('avraham'); cl('.e[data-n="m1"]'); eq('valasz behuzva',e3("[...document.querySelectorAll('.cm-l')].map(x=>x.style.getPropertyValue('--d'))"),['0','1']); q.click('.cm-l:last-of-type [data-act=reply]'); q.wait_for_timeout(80); q.keyboard.type('igazad van'); q.keyboard.press('Enter'); q.wait_for_timeout(80); eq('oda-vissza',e3("[...document.querySelectorAll('.cm-l')].map(x=>x.style.getPropertyValue('--d'))"),['0','1','2'])
q.click('.cm-l:last-of-type [data-act=cfinal]'); q.wait_for_timeout(80); eq('vegleges',[e3("document.querySelectorAll('.cm-l.z').length"),e3("document.querySelectorAll('.fl.cm.z').length")],[1,1]); cl('#dock [data-act=reopen]'); eq('ujranyitva',e3("document.querySelectorAll('.cm-l.z').length"),0)
cl('#bmenu'); cl('[data-tab=props]'); eq('nyitott megbeszeles a listaban',e3("document.querySelectorAll('[data-act=gotalk]').length"),1); cl('[data-act=gotalk]'); eq('odamegy',e3("App.V.sel.n"),'m1'); q.keyboard.press('Escape')
# spelling
cl('.w[data-w="58"]'); cl('#dock [data-act=gloss]'); q.keyboard.type('hozza az esot es meg kerjenek szelett'); q.wait_for_timeout(3500); print('   helyesiras:',e3("document.querySelector('#sp').innerText.replace(/\\s+/g,' ')")); e3("document.querySelector('[data-act=spall]').click()"); q.wait_for_timeout(300); eq('mind javitva',e3("document.querySelector('#gin').value"),'hozza az esőt és meg kérjenek szelett'); q.screenshot(path='/tmp/sp.png'); q.keyboard.press('Tab'); q.keyboard.press('Escape'); q.wait_for_timeout(400); eq('hullamos vonal',e3("[...(CSS.highlights.get('bad')||[])].map(r=>r.toString())"),['szelett'])
q.reload(); q.wait_for_selector('.sheet'); q.wait_for_timeout(300); eq('ujratoltes utan megvan',H(58),'hozza az esőt és meg kérjenek szelett')
# third round: one dispute, one decision; traces; looking back
c4=t.b.new_context(viewport=dict(width=1100,height=760)); q=c4.new_page(); q.on('pageerror',lambda e:t.err.append('ERR4 '+str(e)+(e.stack or '')[:300])); q.goto(t.url); q.wait_for_selector('.sheet'); q.wait_for_timeout(400); e3=q.evaluate
eq('mipne',e3("['מִפְּנֵי','וּמִפְּנֵי','מִפְּנֵיהֶן','הַגְּשָׁמִים'].map(x=>Page.tr(x).t).join(' ')"),'mipné umipné mipnéhen hágesomim')
W66='.w[data-w="66"]'; tr=lambda:e3("Page.tr(Page.am['2a'].w[66]).t"); D=lambda s:e3(f"[...document.querySelectorAll('#dock {s}')].map(x=>x.innerText.trim())"); C=lambda s:(q.keyboard.type(s),q.keyboard.press('Enter'),q.wait_for_timeout(100))
def last(a): e3(f"[...document.querySelectorAll('#dock [data-act={a}]')].pop().click()"); q.wait_for_timeout(120)
def round_(txt):
    who('proba'); cl(W66); q.fill('#trin',txt); cl('#dock [data-act=trsave]'); q.click('#cmin'); C('mert '+txt); who('avraham'); cl(W66)
cl(W66); q.click('#cmin'); C('miert is?'); base=tr(); round_('elso'); eq('gomb kiirja',D('[data-act=cfinal]')[-1],'Elfogadom, legyen: elso'); eq('var',D('.pill')[0],'vár Avrahamra'); last('cfinal'); eq('elfogadas atirja a szot',[tr(),D('.pill')],['elso',['elfogadva','elfogadva']])
who('proba'); cl(W66); last('cmdel'); eq('torles nyoma',[len(D('.cm-l')),D('.cm-l s')],[2,['mert elso']]); last('takeback2'); eq('visszavonta',D('.pill')[-1],'visszavonta'); eq('vegleges marad',tr(),'elso')
who('avraham'); eq('jelzes szama',q.inner_text('#cnt'),'2'); cl('#bmenu'); cl('[data-tab=props]'); txt=q.inner_text('#panel'); eq('jelzes szoveg',['törölte a megjegyzését' in txt,'visszavonta a javaslatát – pedig már elfogadtad' in txt,'hágesomim vagy hágsomim' in txt],[True]*3); q.screenshot(path='/tmp/n1.png'); cl('[data-act=revert]'); eq('vissza a regire',tr(),base); cl('[data-act=seen]'); eq('lattam',e3("document.querySelectorAll('[data-act=seen]').length"),0); cl('#panel [data-act=shut]')
round_('masodik'); last('no'); eq('elutasitas lezarja a vitat',[tr(),D('.pill')[0],D('[data-act=cfinal]')],[base,'elutasítva',[]]); last('reopen'); eq('ujra nyitva',len(D('[data-act=cfinal]'))>0,True)
who('proba'); cl(W66); q.fill('#trin','harmadik'); cl('#dock [data-act=trsave]'); last('takeback'); eq('fuggo visszavonas',[tr(),D('.of'),D('.pill')[-1]],[base,[],'visszavonta']); who('avraham')
i=e3("Page.model('2a').units.find(u=>u.i>57&&u.w[0].f===Page.am['2a'].w[21]).i"); cl(f'.u[data-i="{i}"] .hu'); q.keyboard.press('Control+A'); q.keyboard.type('szólt'); q.keyboard.press('Enter'); q.wait_for_timeout(150); eq('visszafele jelzes iras kozben',[D('.df')!=[],e3("document.activeElement.id")],[True,'gin']); cl('#dock [data-act=look]'); eq('ket mondat',e3("[...document.querySelectorAll('.df .mini .u.sel .hu')].map(x=>x.innerText)"),['szólt','mondta']); q.wait_for_timeout(300); q.screenshot(path='/tmp/n2.png'); eq('jel a szon',e3("document.querySelectorAll('.fl.dd').length"),1)
cl('#dock [data-act=both2]'); eq('marad mindketto',[e3("document.querySelectorAll('.fl.dd').length"),D('.df')],[0,[]]); q.keyboard.press('Escape'); q.keyboard.press('Escape')
cl(f'.u[data-i="{i}"] .hu'); q.keyboard.press('Control+A'); q.keyboard.type('szól'); q.keyboard.press('Enter'); q.wait_for_timeout(100); cl('#dock [data-act=look]'); last('fixold'); eq('regi is atirva',e3("[21,35,51].map(i=>Store.final('bavli/taanit/2a','g.'+i))"),['szól']*3); q.keyboard.press('Escape'); q.keyboard.press('Escape')
cl(W66); cl('#dock [data-act=ask]'); cl('#bmenu'); cl('[data-tab=props]'); eq('kerdes felirva',e3("document.querySelectorAll('[data-act=askdone]').length"),3); q.fill('#newq','uj kerdes'); q.keyboard.press('Enter'); q.wait_for_timeout(80); e3("document.querySelector('[data-act=askdone]').click()"); q.wait_for_timeout(80); eq('kerdes kesz',e3("document.querySelectorAll('[data-act=askdone]').length"),3)
# fourth round: an appeal after the decision
c5=t.b.new_context(viewport=dict(width=1100,height=760)); q=c5.new_page(); q.on('pageerror',lambda e:t.err.append('ERR5 '+str(e)+(e.stack or '')[:300])); q.goto(t.url); q.wait_for_selector('.sheet'); q.wait_for_timeout(400); e3=q.evaluate
P0=lambda:D('.pill')[:2]; cnt=lambda:e3("(document.querySelector('#cnt')||{innerText:''}).innerText"); say=lambda s:(q.click('#cmin'),C(s)); at=lambda u:(who(u),cl(W66))
cl('#bmenu'); cl('[data-tab=who]'); q.fill('#newu','Moshe'); q.keyboard.press('Enter'); q.wait_for_timeout(80); cl('#panel [data-act=shut]')
at('proba'); say('szerintem nem jo'); at('avraham'); last('cfinal'); say('koszonom'); eq('a dontesem utan irok: zarva marad',[P0(),cnt()],[['lezárva'],''])
at('moshe'); eq('lezart vitan is van hely',q.get_attribute('#cmin','placeholder'),'Mégis megfontolandó, hogy…'); base=tr(); say('megis megfontolando'); eq('fellebbezes',[P0(),D('.cm-l')[-1].count('fellebbezés'),tr()],[['fellebbezés, vár Avrahamra','lezárva'],1,base]); eq('segito nem donthet',len(D('[data-act=keepdec]')),0)
who('avraham'); eq('jelez nekem',cnt(),'1'); cl('#bmenu'); cl('[data-tab=props]'); eq('a listaban is fellebbezes',e3("[...document.querySelectorAll('#panel .pill')].map(x=>x.innerText)"),['fellebbezés']); cl('[data-act=gotalk]'); q.wait_for_timeout(200); q.screenshot(path='/tmp/a1.png'); say('miert?'); eq('valaszra var',P0(),['válaszra vár','lezárva']); last('keepdec'); eq('marad a dontes',[P0(),cnt()],[['lezárva'],''])
at('moshe'); q.fill('#trin','negyedik'); cl('#dock [data-act=trsave]'); eq('uj javaslat is fellebbezes',P0(),['fellebbezés, vár Avrahamra','lezárva']); at('avraham'); last('yes'); eq('elfogadott fellebbezes',[tr(),P0()[0]],['negyedik','elfogadva'])
at('moshe'); say('megegyszer'); eq('ujra fellebbez',P0()[0],'fellebbezés, vár Avrahamra'); last('cmdel'); eq('visszavont fellebbezes: a dontes all',P0()[0],'elfogadva'); at('avraham'); eq('a torlest jelzi',cnt(),'1')
e3("""(()=>{const p='bavli/taanit/2a',n=Date.now(),L=Store.L,f=Page.bare(Page.am['2a'].w[70]),k=(d)=>'c.'+(n-d).toString(36);L.avraham[p][k(9000)]={v:{o:'u.70',x:'miert is?'},t:n-9000};L.proba[p][k(7000)]={v:null,t:n-1000};L.proba.rules=L.proba.rules||{};L.proba.rules['t.'+f]={v:'regi',t:n-8000};L.avraham[p]['f.u.70']={v:{c:'proba.'+k(7000),t:n-5000},t:n-5000};Store.rev++;})()"""); cl('.w[data-w="70"]'); eq('a tegnapi allapot',[P0(),len(D('[data-act=cfinal]'))],[['vár Avrahamra','vár Avrahamra'][:len(P0())],1]); last('yes'); eq('es eldontheto',[P0()[0],e3("Page.tr(Page.am['2a'].w[70]).t")],['elfogadva','regi'])
eq('hibak',[e for e in t.err if '404' not in e],[]); print('rendben:',ok); t.end()
