import sys; sys.path.insert(0,'tools')
from align_all import *
import cv2
def bands(L):
    for i,l in enumerate(L): l['t']=l['y0']-7; l['b']=l['y1']+7
    for i in range(len(L)-1):
        a,b=L[i],L[i+1]
        if 0<b['y0']-a['y1']<30 and min(a['x1'],b['x1'])>max(a['x0'],b['x0']): a['b']=b['t']=(a['y1']+b['y0'])/2
    return L
def inv(m,n):
    r=[-1]*n
    for j,i in enumerate(m):
        if i>=0: r[i]=j
    return r
def words(res):
    p=res['p']; g=G[p]; s=''.join(g); L=bands(order([x[3] for x in res['C']]+region(res['F'],res['C'],res['used']))); o,pos=chars(L); m=nw(s,o,SQ); r=inv(m,len(s))
    wid=[];i=0   # which printed word does each read letter belong to
    for li,l in enumerate(L):
        for w in l['w']: wid+=[(li,w)]*len(w[4])
    out=[];k=0
    for w in g:
        J=[r[c] for c in range(k,k+len(w)) if r[c]>=0]; k+=len(w); good=[j for j in J if SQ[IX[s[0]],0] is not None]
        if not J: out.append(None); continue
        ln=collections.Counter(pos[j][0] for j in J).most_common(1)[0][0]; J=sorted(j for j in J if pos[j][0]==ln); cl=[[J[0]]]
        for j in J[1:]:
            if j-cl[-1][-1]>2: cl.append([j])
            else: cl[-1].append(j)
        J=max(cl,key=len)
        x0=min(pos[j][1] for j in J); x1=max(pos[j][2] for j in J); W=collections.Counter(id(wid[j][1]) for j in J)
        for j in {id(wid[j][1]):j for j in J}.values():
            b=wid[j][1]; same=[q for q in range(len(o)) if False]
            if W[id(b)]>=.7*len(b[4]): x0=min(x0,b[0]); x1=max(x1,b[2])
        out.append([ln,x0,x1])
    hit=sum(x is not None for x in out)/len(out)
    # words without a place: between their neighbours
    n=len(out); i=0
    while i<n:
        if out[i] is None:
            j=i
            while j<n and out[j] is None: j+=1
            a=out[i-1] if i else [0,L[0]['x1'],L[0]['x1']]; b=out[j] if j<n else [len(L)-1,L[-1]['x0'],L[-1]['x0']]
            k=j-i
            if a[0]==b[0] or a[1]-L[a[0]]['x0']<25 and b[0]!=a[0]:
                ln=b[0]; hi=a[1] if a[0]==b[0] else L[ln]['x1']; lo=b[2]
            else: ln=a[0]; hi=a[1]; lo=L[ln]['x0']
            if hi-lo<6: lo,hi=min(lo,hi)-3,max(lo,hi)+3
            for q in range(k): out[i+q]=[ln,hi-(q+1)*(hi-lo)/k,hi-q*(hi-lo)/k]
            i=j
        else: i+=1
    # monotone in the reading order
    return L,out,hit
def comments(res,k,S):
    ref=res['ref'][k]; s=res['st'][k]
    if not s or not res['ch'][k]: return [],[],0
    L=bands(orderref(res['ch'][k],region(res['F'],res['ch'][k],res['used']))); o,pos=chars(L); m=nw(s,o,S); r=inv(m,len(s)); out=[];c0=0;ok=0
    for cid,txt in ref:
        n=len(heb(txt)); J=[(i,r[i]) for i in range(c0,c0+n) if r[i]>=0]; c0+=n
        if len(J)<max(3,.25*n): continue
        ok+=n; a,b=J[0][1],J[-1][1]
        sl,sx=pos[a][0],pos[a][2]; el,ex=pos[b][0],pos[b][1]
        # a comment that starts or ends next to the line's edge takes the whole edge
        if L[sl]['x1']-sx<16: sx=L[sl]['x1']
        if ex-L[el]['x0']<16: ex=L[el]['x0']
        if cid is None: continue
        out.append([cid,sl,sx,el,ex,txt])
    return L,out,ok/len(s)
def anchor(p,seg,txt):
    # the Gemara words a comment opens with
    l=LINES[p]; a=l[seg] if seg<len(l) else 0; b=l[seg+1] if seg+1<len(l) else len(G[p])
    dh=re.split(r'\s[–—-]\s|[.:]',txt)[0]; dw=[heb(w) for w in dh.split() if heb(w) and heb(w) not in('גמ','מתני','וכו','כו','הג')][:12]
    q=''.join(dw); s='';own=[]
    for i in range(a,b): s+=G[p][i]; own+=[i]*len(G[p][i])
    if len(q)<2 or not s: return [a,a,0]
    al=fuzz.partial_ratio_alignment(q,s)
    if al.score<60: return [a,min(b-1,a),0]
    if len(q)<=len(s): x,y=al.dest_start,al.dest_end
    else: x,y=al.dest_start,al.dest_end
    return [own[min(x,len(own)-1)],own[max(0,min(y,len(own))-1)],round(al.score)]
if __name__=='__main__':
    R,cnt=pickle.load(open('raw/align.pkl','rb')); S=smat(cnt); OUT={}; rep=[]
    for res in R:
        p=res['p']; L,w,hit=words(res); RL,rc,ro=comments(res,'r',S); TL,tc,to=comments(res,'t',S)
        f=lambda L:[[round(l['t']),round(l['b']),round(l['x0']),round(l['x1'])] for l in L]
        an=lambda C:[dict(k=f'{c[0][0]}.{c[0][1]}',a=anchor(p,c[0][0],c[5]),s=[c[1],round(c[2])],e=[c[3],round(c[4])]) for c in C]
        if p=='2a':   # the framed first word of the tractate
            L=[dict(t=305,b=495,x0=738,x1=1058,y0=305,y1=495)]+L; w=[[0,890,1058],[0,738,890]]+[[a+1,b,c] for a,b,c in w[2:]]
        OUT[p]=dict(gl=f(L),gw=[[a,round(b),round(c)] for a,b,c in w],rl=f(RL),r=an(rc),tl=f(TL),t=an(tc))
        nR=len(comm(RJ,p)); nT=len(comm(TJ,p)); weak=sum(1 for c in OUT[p]['r']+OUT[p]['t'] if c['a'][2]<60)
        rep.append((p,round(hit,3),f'{len(rc)}/{nR}',f'{len(tc)}/{nT}',weak,len(SEG[sidx(p)])==len(LINES[p])))
    json.dump(OUT,open('raw/vilna_full.json','w'),separators=(',',':')); print(*rep,sep='\n')
