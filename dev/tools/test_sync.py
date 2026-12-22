# working together: three devices, a stand-in for Google, no internet now and then
import http.server,threading,functools,subprocess,shutil,json,time,urllib.request,urllib.parse,sys,os
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
SITE='/tmp/mg_site'; shutil.rmtree(SITE,ignore_errors=True); shutil.copytree('app',SITE); open(SITE+'/data/server.json','w').write('{"url":"http://127.0.0.1:8790/exec"}')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8766),functools.partial(H,directory=SITE)); threading.Thread(target=srv.serve_forever,daemon=True).start()
import atexit
fake=subprocess.Popen(['node','tools/fake_google.js','8790'],stdout=subprocess.PIPE); fake.stdout.readline(); atexit.register(fake.kill)
def G(p): return json.load(urllib.request.urlopen('http://127.0.0.1:8790/_/'+p))
ok=0; URL='http://127.0.0.1:8766/'
def eq(n,a,b):
    global ok
    if a==b: ok+=1
    else: print('HIBA',n,'\n   kapott:',a,'\n   vart:  ',b,flush=True)
pw=sync_playwright().start(); br=pw.chromium.launch(executable_path='/usr/bin/google-chrome'); errs=[]
class Dev:
    def __init__(s,name,url=URL,w=1200,h=760,ctx=None):
        s.n=name; s.c=ctx or br.new_context(viewport=dict(width=w,height=h),accept_downloads=True); s.g=s.c.new_page(); s.g.on('pageerror',lambda e:errs.append(name+' '+str(e)+(e.stack or '')[:300])); s.g.goto(url); s.g.wait_for_selector('.sheet,#login:not([hidden])',timeout=30000); s.g.wait_for_timeout(300)
    def e(s,x,*a): return s.g.evaluate(x,*a)
    def cl(s,x): s.g.click(x,timeout=6000); s.g.wait_for_timeout(100)
    def login(s,name,p): s.g.fill('#lname',name); s.g.fill('#lpw',p); s.cl('#lgo'); s.g.wait_for_timeout(500); return s.e("document.querySelector('#login').hidden") or s.g.inner_text('#lerr')
    def sync(s): r=s.e("Sync.run()"); s.g.wait_for_timeout(150); return r
    def tr(s,i,v): s.cl(f'.w[data-w="{i}"]'); s.g.fill('#trin',v); s.cl('#dock [data-act=trsave]')
    def gl(s,i,v): s.cl(f'.u[data-i="{i}"] .hu'); s.g.keyboard.press('Control+A'); s.g.keyboard.type(v); s.g.keyboard.press('Tab'); s.g.keyboard.press('Escape'); s.g.keyboard.press('Escape'); s.g.wait_for_timeout(120)
    def hu(s,i): return s.g.inner_text(f'.u[data-i="{i}"] .hu')
    def stat(s): return s.e("document.querySelector('#stat').title")
    def out(s): return s.e("Store.outCount()")
    def cnt(s): return s.e("(document.querySelector('#cnt')||{innerText:''}).innerText")
# --- first login ---
A=Dev('laptop',URL); A.g.wait_for_selector('#lcode'); eq('a kod a tablazatban van',G('note')[:22],'Az első belépés kódja:'); CODE=G('note')[-11:]; A.g.fill('#lcode','ROSSZ-KOD22'); A.g.fill('#lpw','titok1'); A.g.fill('#lpw2','titok2'); A.cl('#lgo'); eq('ket jelszo nem egyforma',A.g.inner_text('#lerr'),'A két jelszó nem egyforma.'); A.g.fill('#lpw2','titok1'); A.cl('#lgo'); A.g.wait_for_timeout(400); eq('rossz kod',A.g.inner_text('#lerr'),'Nem jó a kód.')
A.g.goto('about:blank'); A.g.goto(URL+'#elso='+CODE); A.g.wait_for_selector('#lpw'); eq('linkkel nem kell kodot irni',A.e("!!document.querySelector('#lcode')"),False); A.g.fill('#lpw','titok1'); A.g.fill('#lpw2','titok1'); A.g.screenshot(path='/tmp/s1.png'); A.cl('#lgo'); A.g.wait_for_timeout(900); eq('elso belepes',[A.e("document.querySelector('#login').hidden"),A.e("location.hash"),A.e("Store.me"),G('note')],[True,'','avraham',''])
X=Dev('masvalaki',URL+'#elso='+CODE); X.g.fill('#lpw','hackkk'); X.g.fill('#lpw2','hackkk'); X.cl('#lgo'); X.g.wait_for_timeout(500); eq('a link csak egyszer jo',[X.g.inner_text('#lerr'),X.e("!!document.querySelector('#lname')")],['Az első belépés már megvolt. Lépj be a jelszavaddal.',True])
eq('rossz jelszo',X.login('Avraham','nemjo1'),'Nem jó a név vagy a jelszó.'); eq('lathatatlan ablak nem kezelheto',X.e("document.querySelector('#bar').inert"),True); X.c.close()
# --- up, and down on the tablet ---
A.gl(58,'nem'); A.tr(66,'Jehuda'); eq('var a feltoltesre',A.out(),2); A.sync(); eq('feltoltve',[A.out(),A.stat()[:9]],[0,'Feltöltve'])
eq('a tablazatban',[[r['n'],r['rows']] for r in G('rows')],[['Taanit',1],['Szabályok',1]] if G('rows')[0]['n']=='Taanit' else [['Szabályok',1],['Taanit',1]])
B=Dev('tablet',w=800,h=1180); eq('tablet belep, heberul irt nevvel',B.login('אברהם','titok1'),True); B.g.wait_for_timeout(700); eq('tableten minden megvan',[B.hu(58),B.e("Page.tr(Page.am['2a'].w[66]).t"),B.out()],['nem','Jehuda',0]); B.g.screenshot(path='/tmp/s2.png')
for _ in range(40):
    k=B.e("caches.open('mg-pics-1').then(c=>c.keys()).then(k=>k.length)")
    if k==59: break
    B.g.wait_for_timeout(500)
eq('elso latogatas utan mind az 59 Vilna-lap megvan',k,59)
# --- helper ---
A.cl('#stat'); A.cl('[data-tab=who]'); A.g.fill('#adduser [name=name]','Móse'); A.g.fill('#adduser [name=pw]','12345'); A.g.click('#adduser button'); A.g.wait_for_timeout(400); eq('rovid jelszo',A.g.inner_text('#toast'),'A jelszó legalább 6 jel legyen.'); A.g.fill('#adduser [name=name]','Móse'); A.g.fill('#adduser [name=pw]','mose123'); A.g.click('#adduser button'); A.g.wait_for_timeout(500); eq('segito felveve',A.e("Object.keys(Store.users)"),['avraham','mose']); A.g.screenshot(path='/tmp/s3.png'); A.cl('#panel [data-act=shut]')
M=Dev('mose'); eq('Mose belep',M.login('mose','mose123'),True); M.g.wait_for_timeout(600); eq('Mose latja a kesz munkat',[M.hu(58),M.e("Store.me"),M.e("document.querySelector('#as').hidden")],['nem','mose',True])
M.cl('#stat'); M.cl('[data-tab=who]'); eq('Mose nem vehet fel mast',M.e("[!!document.querySelector('#adduser'),document.querySelectorAll('[data-act=uoff]').length]"),[False,0]); eq('a szerver sem engedi',M.e("Sync.user({what:'add',name:'X',pw:'xxxxxx'}).then(r=>r.error)"),'owner'); M.cl('#panel [data-act=shut]')
M.gl(59,'kérjük'); M.cl('.w[data-w="58"]'); M.g.click('#cmin'); M.g.keyboard.type('biztos?'); M.g.keyboard.press('Enter'); M.g.wait_for_timeout(100); M.sync(); eq('Mosenal var',M.hu(59),'kérjük')
A.g.evaluate("document.activeElement.blur()"); A.sync(); eq('Avraham jelzest kap',[A.cnt(),A.hu(59),A.e("App.groups().length")],['2','',1]); A.cl('.w[data-w="59"]'); A.cl('#dock [data-act=yes]'); A.sync(); M.sync(); eq('elfogadva Mosenal is',[M.hu(59),M.e("Store.final('bavli/taanit/2a','g.59')"),M.e("App.groups().length")],['kérjük','kérjük',0])
# --- typing is never disturbed ---
A.g.keyboard.press('Escape'); A.cl('.u[data-i="60"] .hu'); A.g.keyboard.type('fel'); B.gl(61,'az esőket'); B.sync(); A.sync(); eq('iras kozben nem zavar',[A.e("document.activeElement.id"),A.e("document.activeElement.value"),A.e("Store.final('bavli/taanit/2a','g.61')")],['gin','fel','az esőket']); A.g.keyboard.type('ett'); A.g.keyboard.press('Tab'); A.g.keyboard.press('Escape'); A.g.keyboard.press('Escape'); A.g.wait_for_timeout(200); eq('utana megjelenik',[A.hu(60),A.hu(61)],['felett','az esőket'])
# --- a helper who sends rubbish or code cannot hurt the others ---
evil="<img src=x onerror=window.X=1>"; J=json.dumps
bad=[['bavli/taanit/2a','g.75',J(evil)],['bavli/taanit/2a','n.ok1',J({'a':75,'x':evil,'s':1})],['bavli/taanit/2a','n."><img src=x onerror=window.X=1>',J({'a':75,'x':'a','s':1})],['bavli/taanit/2a','c.zz1',J({'o':'u.75','x':evil})],['bavli/taanit/2a','c.zz2',J({'o':'u.75"><img src=x onerror=window.X=1>','x':'a'})],['bavli/taanit/2a','c.zz3',J({'o':5})],['bavli/taanit/2a','g.76',J({'a':1})],['bavli/taanit/2a','g.77','5'],['bavli/taanit/2a','n.b2',J({'a':'x'})],['bavli/taanit/2a','n.b3','"x"'],['bavli/taanit/2a','z.g.75','7'],['bavli/taanit/2a','p.u.75','{}'],['bavli/taanit/2a','h.75',J(evil)],['bavli/taanit/2a','j.76',J(evil)],['bavli/taanit/999a','g.5',J('x')],['bavli/taanit/2a','g.99999',J('x')],['rules','t.'+evil,J(evil)],['rules','q.zz',J({'x':evil,'aid':'"><img src=x onerror=window.X=1>'})],['rules','q.zy',J({'x':evil})],['rules','w.'+evil,'1'],['rules','k.1','1'],['../x','g.1','1'],['bavli/taanit/2a','G.1','1']]
r=M.e("""async (l)=>{const t=Date.now();const r=await (await fetch(Sync.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({a:'sync',tok:Sync.sess.tok,books:{},out:l.map((x,i)=>[x[0],x[1],t+i,x[2]])})})).json();return [r.ok,r.bad]}""",bad); eq('ertelmetlen sorokat a szerver eldob',r,[True,[21,22]])
A.sync(); A.cl('.w[data-w="75"]'); 
for tab in ('props','rules','who','save'): A.cl('#bmenu'); A.cl(f'[data-tab={tab}]'); A.cl('#panel [data-act=shut]')
A.g.wait_for_timeout(200); eq('idegen kod nem fut le, az app el',[A.e("window.X||0"),A.e("document.querySelectorAll('#sheets img,#dock img,#panel img').length"),A.e("Page.model('2a').units.length>50")],[0,0,True]); A.g.keyboard.press('Escape')
M.sync(); M.e("(()=>{const L=Store.L.mose;for(const p in L)for(const k in L[p])if(/^(g\\.7[5-7]|h\\.75|j\\.76|n\\.|c\\.zz|t\\.<|q\\.|w\\.|z\\.)/.test(k))Store.setRaw(p,k,null)})()"); M.sync(); M.e("App.setAmud('2a')"); A.sync()
# --- without internet on two devices ---
A.sync(); B.sync(); B.c.set_offline(True); B.gl(62,'tablet'); B.gl(63,'csak tablet'); B.sync(); eq('net nelkul: szamlal',[B.out(),B.stat(),B.g.inner_text('#stat .sm')],[2,'Nincs net, 2 feltöltésre vár','↑2']); B.g.screenshot(path='/tmp/s4.png')
A.gl(62,'laptop'); A.sync(); B.g.wait_for_timeout(50); B.gl(64,'később'); B.g.wait_for_timeout(300); B.c.close() if False else None
B.g.reload(); B.g.wait_for_selector('.sheet',timeout=20000); B.g.wait_for_timeout(600); eq('net nelkul ujranyitva',[B.hu(63),B.hu(64),B.out(),B.e("document.querySelector('#login').hidden")],['csak tablet','később',3,True])
B.c.set_offline(False); B.g.wait_for_timeout(200); B.sync(); A.sync(); eq('utana egyforma mindketton',[[d.hu(i) for i in (62,63,64)] for d in (A,B)],[['laptop','csak tablet','később']]*2)
# --- Google hiccups ---
G('fail?n=2'); A.gl(65,'mondja ő'); eq('hiba eseten nem vesz el',[A.sync(),A.out(),A.sync(),A.stat()],[False,1,False,'Nem megy a feltöltés, 1 vár']); eq('harmadszorra felment',[A.sync(),A.out()],[True,0])
G('slow?ms=400'); A.gl(67,'lassu'); A.e("void Sync.run()"); A.g.wait_for_timeout(120); A.gl(68,'kozben'); A.g.wait_for_timeout(1800); G('slow?ms=0'); A.sync(); B.sync(); eq('feltoltes kozben irva sem vesz el',[B.hu(67),B.hu(68),A.out()],['lassu','kozben',0])
# --- the table was deleted: the devices bring everything back ---
n=A.e("Object.values(Store.L.avraham).reduce((s,p)=>s+Object.keys(p).length,0)"); G('drop?name=Taanit'); A.gl(69,'ujra'); A.sync(); M.sync(); r={x['n']:x['rows'] for x in G('rows')}; N=lambda d,u:d.e("(u)=>Object.entries(Store.L[u]).filter(([p])=>p.startsWith('bavli/taanit/')).reduce((n,[,x])=>n+Object.keys(x).length,0)",u); mm=N(M,'mose'); ar=N(A,'avraham'); rows=[x for x in G('rows?k=999') if x['n']=='Taanit'][0]['last']; ks=[(x[1],x[3],x[4]) for x in rows]; dup=[k for k in set(ks) if ks.count(k)>1]; eq('torolt tablazat ujra megtelik',[len(set((x[1],x[3]) for x in rows)),dup],[ar+mm,[]])
C=Dev('uj gep'); C.login('avraham','titok1'); C.g.wait_for_timeout(700); eq('uj gepen is minden',[[C.hu(i) for i in (58,59,62,64,68,69)],C.e("Store.everyones('bavli/taanit/2a','c.').length")],[['nem','kérjük','laptop','később','kozben','ujra'],1])
# --- the trial's backup goes in, only his own layer ---
bk={'app':'magyar-gemara','v':1,'users':{'avraham':{'n':'Avraham'},'proba':{'n':'Próba segítő'}},'layers':{'avraham':{'bavli/taanit/2a':{'g.80':{'v':'régi munka','t':1797970000000}}},'proba':{'bavli/taanit/2a':{'g.81':{'v':'proba','t':1797970000000}}}}}
C.cl('#stat'); C.g.set_input_files('#file',{'name':'m.json','mimeType':'application/json','buffer':json.dumps(bk).encode()}); C.g.wait_for_timeout(900); eq('regi mentes betoltve es feltoltve',[C.e("Store.final('bavli/taanit/2a','g.80')"),C.e("!!Store.L.proba"),C.out()],['régi munka',False,0]); A.sync(); eq('a masik gepen is',A.e("Store.final('bavli/taanit/2a','g.80')"),'régi munka')
C.cl('#panel [data-act=shut]')
# --- two windows on one device ---
C2=Dev('masodik ablak',ctx=C.c); eq('ket ablak: szol',C2.g.inner_text('#login p'),'Az app már nyitva van ezen a készüléken egy másik ablakban.'); C.gl(70,'elso ablak'); C2.cl('#lhere'); C2.g.wait_for_timeout(1500); C2.g.wait_for_selector('.sheet'); C2.g.wait_for_timeout(500); eq('atvette, semmi sem veszett el',[C2.hu(70),C2.e("document.querySelector('#login').hidden"),C.e("document.querySelector('#login').hidden")],['elso ablak',True,False])
# --- blocked helper, changed password ---
A.cl('#stat'); A.cl('[data-tab=who]'); A.cl('[data-act=uoff]'); A.g.wait_for_timeout(500); M.gl(71,'meg irtam'); M.sync(); M.g.wait_for_timeout(200); eq('letiltott segito kint van, a munkaja megvan',[M.e("document.querySelector('#login').hidden"),M.out(),M.g.inner_text('#lf p')],[False,1,'Lépj be újra. Amit írtál, megvan ezen a készüléken.']); eq('nem is lephet be',M.login('mose','mose123'),'Nem jó a név vagy a jelszó.')
A.cl('[data-act=uon]'); A.g.wait_for_timeout(400); A.cl('[data-act=pwopen][data-u=mose]'); A.g.fill('.pwf[data-pw] [name=pw]','ujmose1'); A.g.click('.pwf[data-pw] button'); A.g.wait_for_timeout(500); eq('uj jelszoval belep, es feltolti',[M.login('mose','ujmose1'),M.sync(),M.out()],[True,True,0])
A.cl('[data-act=pwopen][data-u=avraham]'); A.g.fill('[name=old]','rossz1'); A.g.fill('.pwf[data-pw] [name=pw]','titok9'); A.g.click('.pwf[data-pw] button'); A.g.wait_for_timeout(400); eq('regi jelszo kell',A.g.inner_text('#toast'),'Nem jó a név vagy a jelszó.'); A.g.fill('[name=old]','titok1'); A.g.click('.pwf[data-pw] button'); A.g.wait_for_timeout(600); eq('jelszocsere',[A.g.inner_text('#toast'),A.sync()],['Az új jelszó kész.',True]); B.sync(); B.g.wait_for_timeout(200); eq('a tablet ujra kerdezi',B.e("document.querySelector('#login').hidden"),False); eq('uj jelszo a tableten',B.login('Avraham','titok9'),True)
G('pw'); CODE2=G('note')[-11:]; eq('uj kod lett',CODE2!=CODE and len(CODE2)==11,True); A.g.goto('about:blank'); A.g.goto(URL+'#elso='+CODE2); A.g.wait_for_timeout(1200); eq('elfelejtett jelszo: uj koddal megy',A.e("!!document.querySelector('#lpw')"),True); A.g.fill('#lpw','titok5') if A.e("!!document.querySelector('#lpw')") else None; A.g.fill('#lpw2','titok5') if A.e("!!document.querySelector('#lpw2')") else None; A.cl('#lgo') if A.e("!!document.querySelector('#lgo')") else None; A.g.wait_for_timeout(700); eq('es minden megvan',A.hu(69),'ujra')
# --- logout ---
A.gl(72,'utolso'); A.cl('#stat'); A.cl('[data-tab=who]'); A.cl('[data-act=logout]'); A.g.wait_for_timeout(900); eq('kilepeskor elobb feltolt',[A.out(),A.e("document.querySelector('#login').hidden")],[0,False])
# --- a new version of the app ---
s=open(SITE+'/sw.js').read(); open(SITE+'/sw.js','w').write(s.replace("'mg-dev'","'mg-uj'")); open(SITE+'/js/i18n.js','a').write('\nwindow.UJ=1;'); C2.g.reload(); C2.g.wait_for_selector('.sheet'); 
try: C2.g.wait_for_selector('#toast [data-act=reload]',timeout=15000); eq('elobb a regi fut',C2.e("window.UJ||0"),0); C2.cl('#toast [data-act=reload]'); C2.g.wait_for_timeout(1500); C2.g.wait_for_selector('.sheet'); eq('utana az uj',[C2.e("window.UJ||0"),C2.hu(70)],[1,'elso ablak'])
except Exception as x: C2.g.screenshot(path='/tmp/s5.png'); print('HIBA uj valtozat',str(x)[:1500])
eq('konzol hibak',errs,[]); print('rendben:',ok); print('hivasok:',G('calls')['calls']); br.close(); pw.stop(); fake.kill()
