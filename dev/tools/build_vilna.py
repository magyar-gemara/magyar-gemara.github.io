# crops and whitens the scans, moves the places to the cropped picture: app/img/taanit/<amud>.webp + app/data/taanit.vilna.json
import sys; sys.path.insert(0,'tools')
from align import *
import cv2
D=json.load(open('raw/vilna_full.json')); OUT={}; os.makedirs('app/img/taanit',exist_ok=True); os.makedirs('app/data',exist_ok=True); tot=0
for p in AM:
    im=cv2.imread(f'raw/vilna/{p}.jpg',0)
    ws=[w for psm in(3,) for f in load(p,psm) for w in f['w']]
    bg=cv2.GaussianBlur(cv2.dilate(im,np.ones((25,25),np.uint8)),(0,0),18); n=np.clip(im.astype(np.float32)/np.maximum(bg,60)*255,0,255)
    n=np.clip((n-70)*(255/(232-70)),0,255).astype(np.uint8)
    ink=(n<110).astype(np.uint8); ink[:60]=0; ink[-60:]=0; ink[:,:40]=0; ink[:,-40:]=0
    ink=cv2.morphologyEx(ink,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
    cols=ink[100:2100].sum(0); rows=ink.sum(1)
    xs=np.where(cv2.blur(cols.astype(np.float32).reshape(1,-1),(41,1))[0]>4)[0]; ys=np.where(cv2.blur(rows.astype(np.float32).reshape(-1,1),(1,25))[:,0]>4)[0]
    x0,x1=max(0,xs[0]-4),min(im.shape[1],xs[-1]+4); y0,y1=max(0,ys[0]-4),min(im.shape[0],ys[-1]+4)
    c=n[y0:y1,x0:x1]; ok,b=cv2.imencode('.webp',cv2.cvtColor(c,cv2.COLOR_GRAY2BGR),[cv2.IMWRITE_WEBP_QUALITY,42]); b.tofile(f'app/img/taanit/{p}.webp'); tot+=len(b)
    d=D[p]; mvL=lambda L:[[round(t-y0),round(b_-y0),round(a-x0),round(z-x0)] for t,b_,a,z in L]; mc=lambda C:[[q['k'],q['a'][0],q['a'][1],q['s'][0],round(q['s'][1]-x0),q['e'][0],round(q['e'][1]-x0)] for q in C]
    OUT[p]=dict(s=[int(x1-x0),int(y1-y0)],gl=mvL(d['gl']),gw=[v for a,b1,c1 in d['gw'] for v in(a,round(b1-x0),round(c1-x0))],rl=mvL(d['rl']),r=mc(d['r']),tl=mvL(d['tl']),t=mc(d['t']))
json.dump(OUT,open('app/data/taanit.vilna.json','w'),separators=(',',':'))
print('kepek MB',round(tot/1e6,1),'json KB',os.path.getsize('app/data/taanit.vilna.json')//1024,{tuple(v['s']) for v in list(OUT.values())[:8]},'max',max(v['s'] for v in OUT.values()),min(v['s'] for v in OUT.values()))
