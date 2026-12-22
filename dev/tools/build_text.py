# Dicta text -> data/taanit.json : amudim, words, where each Dicta line starts, chapters
import re,json,unicodedata
t=unicodedata.normalize('NFC',open('/home/claude/research/taanit.txt',encoding='utf-8').read())
HE={'א':1,'ב':2,'ג':3,'ד':4,'ה':5,'ו':6,'ז':7,'ח':8,'ט':9,'י':10,'כ':20,'ל':30}
am=[];ch=[];cur=None;pend=None;n=0
for l in t.splitlines():
    l=l.strip()
    if not l: continue
    m=re.match(r'\*\*\*\s*דף\s+(\S+?)([.:])\s*\*\*\*',l)
    if m:
        d=sum(HE[c] for c in m[1]); cur=dict(id=f"{d}{'a' if m[2]=='.' else 'b'}",he=m[1]+m[2],w=[],l=[]); am.append(cur); continue
    if cur is None: continue
    cur['l'].append(len(cur['w'])); ws=l.split()
    if ws[0].startswith('הֲדַרַן') and len(ws)>1 and ws[1].startswith('עֲלָ'): ch.append(dict(end=[cur['id'],len(cur['w'])],name=' '.join(ws[2:])))
    cur['w']+=ws
chap=[];start=['2a',0]
names=[('Mééjmoszáj','מאימתי'),('Széder táánijosz kécád','סדר תעניות כיצד'),('Széder táánijosz élu','סדר תעניות אלו'),('Bislojso perokim','בשלשה פרקים')]
for i,c in enumerate(ch):
    chap.append(dict(n=i+1,he=names[i][1],from_=start)); a=next(x for x in am if x['id']==c['end'][0])
    k=[q for q in a['l'] if q>c['end'][1]]; start=[a['id'],k[0]] if k else None
for c in chap: c['from']=c.pop('from_')
json.dump(dict(id='taanit',series='bavli',hu='Taanit',he='תענית',amudim=am,chapters=chap),open('data/taanit.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(am),sum(len(a['w']) for a in am),chap,[c['name'] for c in ch])
