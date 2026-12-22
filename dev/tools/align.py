import json,re,csv,ctypes,collections,sys,os
import numpy as np
from rapidfuzz import fuzz
AL='אבגדהוזחטיךכלםמןנסעףפץצקרשת'; IX={c:i for i,c in enumerate(AL)}; K=len(AL)
lib=ctypes.CDLL('tools/nw.so')
def heb(s): return re.sub('[^א-ת]','',s)
def nonik(s): return re.sub('[\u0591-\u05c7]','',s)
def amudim():
    out=[]
    for d in range(2,32):
        out.append(f'{d}a'); 
        if d<31: out.append(f'{d}b')
    return out
AM=amudim()
def sidx(p): return (int(p[:-1])-1)*2+(p[-1]=='b')
T=json.load(open('data/taanit.json'))
G={a['id']:[heb(nonik(w)) for w in a['w']] for a in T['amudim']}
RJ=json.load(open('raw/rashi.json'))['text']; TJ=json.load(open('raw/tosafot.json'))['text']
def comm(J,p):
    x=J[sidx(p)] if sidx(p)<len(J) else []
    return [((si,k),re.sub(r'<[^>]+>','',c)) for si,seg in enumerate(x) for k,c in enumerate(seg) if heb(c)]
def load(p,psm):
    rows=[]
    for r in csv.DictReader(open(f'raw/ocr/{p}_{psm}.tsv',encoding='utf-8'),delimiter='\t',quoting=csv.QUOTE_NONE):
        if r['level']!='5' or not heb(r['text'] or ''): continue
        x,y,w,h=[int(r[k])/1.6 for k in('left','top','width','height')]
        if h>75 or w>520: continue
        rows.append((int(r['block_num']),int(r['par_num']),int(r['line_num']),x,y,x+w,y+h,heb(r['text'])))
    L=collections.OrderedDict()
    for r in rows: L.setdefault(r[:3],[]).append(r[3:])
    fr=[]
    for ws in L.values():
        ws=sorted(ws,key=lambda w:-w[2]); cur=[ws[0]]
        for w in ws[1:]:
            if cur[-1][0]-w[2]>26: fr.append(cur); cur=[w]
            else: cur.append(w)
        fr.append(cur)
    hd=[np.median([(w[1]+w[3])/2 for w in c]) for c in fr if any(w[4] in('תענית','פרק') for w in c)]; hd=[y for y in hd if y<300]; top=min(hd)+24 if hd else 0
    F=[]
    for c in fr:
        while True:
            k=[i for i in range(len(c)-1) if c[i][4]=='תורה' and re.fullmatch('א[ויר]*[רי]',c[i+1][4])]
            if not k: break
            del c[k[0]:k[0]+2]
        if not c or np.median([(w[1]+w[3])/2 for w in c])<top: continue
        x0=min(w[0] for w in c); x1=max(w[2] for w in c); ys=np.median([(w[1]+w[3])/2 for w in c]); hh=np.median([w[3]-w[1] for w in c])
        F.append(dict(w=c,x0=x0,x1=x1,y=float(ys),h=float(hh),t=''.join(w[4+0] if len(w)==5 else w[4] for w in c)))
    return F
def nw(ref,ocr,S,ga=-.6,gb=-.6):
    a=np.array([IX[c] for c in ref],np.int32); b=np.array([IX[c] for c in ocr],np.int32); m=np.empty(len(b),np.int32)
    lib.nw(a.ctypes.data_as(ctypes.c_void_p),len(a),b.ctypes.data_as(ctypes.c_void_p),len(b),S.astype(np.float32).ctypes.data_as(ctypes.c_void_p),K,ctypes.c_float(ga),ctypes.c_float(gb),m.ctypes.data_as(ctypes.c_void_p))
    return m
SQ=np.full((K,K),-1.0,np.float32); np.fill_diagonal(SQ,1.0)
for a,b in ('ךכ','םמ','ןנ','ףפ','ץצ','דר','הח','הת','וז','ונ','ון','יו','סם','כב','גנ','חת','הד'): SQ[IX[a],IX[b]]=SQ[IX[b],IX[a]]=.2
