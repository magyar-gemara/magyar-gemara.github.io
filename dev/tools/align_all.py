# words of the Gemara, and every Rashi / Tosafot comment -> places on the Vilna scans. Output: data/taanit.vilna.json (full scan coordinates)
import sys; sys.path.insert(0,'tools')
from align import *
from align_run import chain,locate,M0
import pickle
from concurrent.futures import ProcessPoolExecutor
SEG=json.load(open('raw/taanit_dav.json'))['text']; LINES={a['id']:a['l'] for a in T['amudim']}
def prevof(p): i=AM.index(p); return AM[i-1] if i else None
def refs(J,p):
    q=prevof(p); out=[]
    if q:
        c=comm(J,q)[-1:]; out+=[(None,x) for _,x in c]
    return out+comm(J,p)
def smat(cnt=None):
    S=np.full((K,K),-.8,np.float32)
    if cnt is None:
        for c in AL: S[IX[c],IX[c]]=.6; S[IX[c],IX[M0[c]]]=1
        return S
    P=(cnt+.3)/(cnt+.3).sum(1,keepdims=True); q=(cnt.sum(0)+1)/(cnt.sum(0)+1).sum()
    return np.clip(np.log(P/q)*.55,-1.2,1.6).astype(np.float32)
def mapping(cnt):
    m={}
    for c in AL: m[c]=AL[int(np.argmax(cnt[IX[c]]))] if cnt is not None and cnt[IX[c]].sum()>20 else M0[c]
    return m
def region(F,C,used):
    # unread or badly read pieces of the same column, by geometry
    if not C: return []
    lines=[x[3] for x in C]; out=[]
    for f in F:
        if id(f) in used or f['h']>34: continue
        near=sorted(lines,key=lambda l:abs(l['y']-f['y']))[:2]
        if abs(near[0]['y']-f['y'])>60: continue
        for l in near:
            ov=min(l['x1'],f['x1'])-max(l['x0'],f['x0'])
            if ov>.75*(f['x1']-f['x0']) and .6<f['h']/max(1,l['h'])<1.7: out.append(f); break
    return out
def order(fr):
    # pieces -> printed lines (top to bottom, right to left)
    fr=sorted(fr,key=lambda f:f['y']); L=[]
    for f in fr:
        if L and abs(np.mean([g['y'] for g in L[-1]])-f['y'])<9 and all(min(g['x1'],f['x1'])-max(g['x0'],f['x0'])<8 for g in L[-1]): L[-1].append(f)
        else: L.append([f])
    out=[]
    for i,l in enumerate(L):   # pieces of another column at the same height do not belong to this one
        l=sorted(l,key=lambda f:-f['x1']); cl=[[l[0]]]
        for f in l[1:]:
            if cl[-1][-1]['x0']-f['x1']>30: cl.append([f])
            else: cl[-1].append(f)
        if len(cl)>1:
            nb=[g for k in range(max(0,i-3),min(len(L),i+4)) if k!=i for g in L[k]]
            sc=lambda c:sum(max(0,min(g['x1'],max(f['x1'] for f in c))-max(g['x0'],min(f['x0'] for f in c))) for g in nb)-3*sum(max(0,min(f['x1'] for f in [dict(x1=min(g['x0'] for g in nb))])-f['x0']) for f in c)
            l=max(cl,key=sc)
        L[i]=l
    for l in L:
        w=sorted([w for f in l for w in f['w']],key=lambda w:-w[2]); med=np.median([x[3]-x[1] for x in w]); core=[x for x in w if x[3]-x[1]<1.6*med] or w
        out.append(dict(w=w,y0=float(np.median([x[1] for x in core])),y1=float(np.median([x[3] for x in core])),x0=min(x[0] for x in w),x1=max(x[2] for x in w)))
    return out
def lineof(l):
    w=sorted([w for f in l for w in f['w']],key=lambda w:-w[2]); med=np.median([x[3]-x[1] for x in w]); core=[x for x in w if x[3]-x[1]<1.6*med] or w
    return dict(w=w,y0=float(np.median([x[1] for x in core])),y1=float(np.median([x[3] for x in core])),x0=min(x[0] for x in w),x1=max(x[2] for x in w))
def orderref(C,extra=()):
    it=[(x[1],x[3]) for x in C]
    for f in extra:   # an unread piece goes after the read piece above it in the same column
        up=[(p,g) for p,g in it if g['y']<=f['y']+6 and min(g['x1'],f['x1'])-max(g['x0'],f['x0'])>.5*min(f['x1']-f['x0'],g['x1']-g['x0'])]
        dn=[(p,g) for p,g in it if abs(g['y']-f['y'])<9]
        if dn: it.append((dn[0][0]+.1,f))
        elif up: p,g=max(up,key=lambda a:a[1]['y']); it.append((p+len(g['t'])*.9,f))
    it.sort(key=lambda a:a[0]); L=[]
    for p,f in it:
        for l in L[-2:]:
            if abs(np.mean([g['y'] for g in l])-f['y'])<9 and all(min(g['x1'],f['x1'])-max(g['x0'],f['x0'])<8 for g in l) and min(abs(g['x0']-f['x1']) if g['x0']>=f['x1']-8 else abs(f['x0']-g['x1']) for g in l)<70: l.append(f); break
        else: L.append([f])
    return [lineof(l) for l in L]
def chars(L):
    s=[];pos=[]
    for li,l in enumerate(L):
        for w in l['w']:
            n=len(w[4]); st=(w[2]-w[0])/n
            for k,c in enumerate(w[4]): s.append(c); pos.append((li,w[2]-(k+1)*st,w[2]-k*st))
    return ''.join(s),pos
def runs(items,n):
    # items (y,refpos,w,frag); chains until no larger hole of the text can be filled; result in the order of the text
    left=list(items); out=[]
    for it in range(6):
        cov=np.zeros(n+1,bool)
        for x in out: cov[max(0,x[1]):x[1]+len(x[3]['t'])]=1
        cand=[x for x in left if cov[max(0,x[1]):x[1]+len(x[3]['t'])].mean()<.35] if it else left
        C=chain(cand)
        if not C or sum(len(x[3]['t']) for x in C)<(30 if it else 1): break
        out+=C; ids={id(x[3]) for x in C}; left=[x for x in left if id(x[3]) not in ids]
    return sorted(out,key=lambda x:x[1])
def match(F,p,mp,ref,st):
    g=''.join(G[p]); C=chain([x[:4] for x in locate(F,g,{},7,62)]); used={id(x[3]) for x in C}
    F2=[f for f in F if id(f) not in used]
    loc={k:locate(F2,st[k],mp,8,50) if st[k] else [] for k in st}; sc={k:{id(x[3]):x[4] for x in v} for k,v in loc.items()}
    ch={}
    for k,o in(('r','t'),('t','r')): ch[k]=runs([x[:4] for x in loc[k] if x[4]>=sc[o].get(id(x[3]),0)],len(st[k]))
    return C,ch
def clean(F,C,ch):
    # the printed block: outer edges of the well read lines; margins (Rabbenu Chananel, notes) and the small notes below stay out
    big=[x[3] for x in C if len(x[3]['t'])>14]+[x[3] for k in 'rt' for x in ch[k] if len(x[3]['t'])>12]
    if len(big)<20: return F
    def edge(v,sign):
        v=np.sort(np.array(v)); best=None   # the outermost place where at least 6 line ends agree within 10 px
        for x in (v if sign<0 else v[::-1]):
            if np.sum(np.abs(v-x)<=10)>=6: return x
        return v[0] if sign<0 else v[-1]
    # Gemara and wide lines first: a margin column never holds more than a third of the width
    wide=[f for f in big if f['x1']-f['x0']>215]
    l=edge([f['x0'] for f in wide],-1); r=edge([f['x1'] for f in wide],1)
    hr=np.median([x[3]['h'] for k in 'rt' for x in ch[k]] or [17])
    return [f for f in F if f['x0']>l-22 and f['x1']<r+22 and f['h']>.74*hr]
def page(a):
    p,cnt=a; res=None; mp=mapping(cnt)
    ref={k:refs(J,p) for k,J in(('r',RJ),('t',TJ))}; st={k:''.join(heb(c) for _,c in v) for k,v in ref.items()}; n=len(''.join(G[p]))
    for psm in (3,11):
        if not os.path.exists(f'raw/ocr/{p}_{psm}.tsv'): continue
        F=load(p,psm); C,ch=match(F,p,mp,ref,st); F=clean(F,C,ch); C,ch=match(F,p,mp,ref,st)
        used={id(x[3]) for x in C}|{id(x[3]) for k in ch for x in ch[k]}
        cov=[sum(len(x[3]['t']) for x in C)/n]+[sum(len(x[3]['t']) for x in ch[k])/max(1,len(st[k])) for k in 'rt']
        tot=cov[0]*n+cov[1]*len(st['r'])+cov[2]*len(st['t'])
        if res is None or tot>res['tot']: res=dict(p=p,psm=psm,tot=tot,cov=cov,F=F,C=C,ch=ch,used=used,ref=ref,st=st)
    return res
def confus(res,S):
    cnt=np.zeros((K,K))
    for k in 'rt':
        L=orderref(res['ch'][k]); o,_=chars(L)
        if len(o)<50: continue
        m=nw(res['st'][k],o,S)
        for j,i in enumerate(m):
            if i>=0: cnt[IX[res['st'][k][i]],IX[o[j]]]+=1
    return cnt
if __name__=='__main__':
    pages=sys.argv[1:] or AM; ex=ProcessPoolExecutor(2)
    cnt=None
    for it in range(3):
        R=list(ex.map(page,[(p,cnt) for p in pages])); S=smat(cnt); cnt=sum(confus(r,S) for r in R)
        print(it,'G %.3f R %.3f T %.3f'%tuple(np.mean([r['cov'][i] for r in R if i<2 or r['st']['t']]) for i in range(3)),' '.join(f'{c}>{mapping(cnt)[c]}' for c in AL if mapping(cnt)[c]!=c)); sys.stdout.flush()
    pickle.dump((R,cnt),open('raw/align.pkl','wb'))
    print([(r['p'],r['psm'],[round(c,2) for c in r['cov']]) for r in R if r['cov'][0]<.9 or r['cov'][1]<.6])
