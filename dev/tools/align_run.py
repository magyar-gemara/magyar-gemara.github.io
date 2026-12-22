import sys; sys.path.insert(0,'tools')
from align import *
from rapidfuzz.distance import Levenshtein
# Rashi letters as the Hebrew reader sees them: learned below, first guess here
M0=dict(zip(AL,AL)); M0.update({'ה':'ס','ם':'ס','ש':'ס','ב':'כ','א':'ל','ח':'ס','צ':'ל','ע':'פ'})
def chain(items):
    # items: (y, refpos, weight, frag); best chain with y and refpos both growing
    items=sorted(items,key=lambda a:(a[0],a[1])); best=[0]*len(items); pr=[-1]*len(items)
    for i,(y,p,w,f) in enumerate(items):
        best[i]=w
        for j in range(i):
            if items[j][1]<p+4 and items[j][0]<y-6 or (abs(items[j][0]-y)<=6 and items[j][1]<p and items[j][3]['x0']>f['x0']):
                gap=p-items[j][1]-len(items[j][3]['t']); pen=min(abs(gap)*.02,3)
                if best[j]+w-pen>best[i]: best[i]=best[j]+w-pen; pr[i]=j
    if not items: return []
    i=int(np.argmax(best)); out=[]
    while i>=0: out.append(items[i]); i=pr[i]
    return out[::-1]
def locate(F,ref,mp,minlen,thr):
    R=''.join(mp.get(c,c) for c in ref); out=[]
    for f in F:
        if len(f['t'])<minlen or len(f['t'])>=len(R): continue
        a=fuzz.partial_ratio_alignment(f['t'],R,score_cutoff=thr)
        if a: out.append((f['y'],a.dest_start-a.src_start,(a.score-thr+8)/20*len(f['t'])/10,f,a.score))
    return out
def side(p): return 'R' if p[-1]=='a' else 'L'
if __name__=='__main__':
    for p in (sys.argv[1:] or ['2a','2b','7a','15b','24a']):
        F=load(p,3); g=''.join(G[p]); 
        L=locate(F,g,{},7,62); C=chain([x[:4] for x in L])
        cov=sum(len(x[3]['t']) for x in C)/len(g)
        hs=[x[3]['h'] for x in C]
        prev=AM[AM.index(p)-1] if p!='2a' else None
        r=[c for _,c in (comm(RJ,prev)[-1:] if prev else [])+comm(RJ,p)]; t=[c for _,c in (comm(TJ,prev)[-1:] if prev else [])+comm(TJ,p)]
        rs=''.join(heb(c) for c in r); ts=''.join(heb(c) for c in t)
        used={id(x[3]) for x in C}; F2=[f for f in F if id(f) not in used]
        LR=locate(F2,rs,M0,10,48); LT=locate(F2,ts,M0,10,48)
        sR={id(x[3]):x[4] for x in LR}; sT={id(x[3]):x[4] for x in LT}
        CR=chain([x[:4] for x in LR if x[4]>=sT.get(id(x[3]),0)]); CT=chain([x[:4] for x in LT if x[4]>sR.get(id(x[3]),0)])
        print(p,'frag',len(F),'G sor',len(C),'fedes %.2f'%cov,'h',round(np.median(hs),1),'| R',len(rs),len(CR),'%.2f'%(sum(len(x[3]['t']) for x in CR)/max(1,len(rs))),'x',round(np.median([x[3]['x0'] for x in CR] or [0])),round(np.median([x[3]['x1'] for x in CR] or [0])),'| T',len(ts),len(CT),'%.2f'%(sum(len(x[3]['t']) for x in CT)/max(1,len(ts))),'x',round(np.median([x[3]['x0'] for x in CT] or [0])),round(np.median([x[3]['x1'] for x in CT] or [0])))
