import cv2,json,sys,numpy as np
D=json.load(open('raw/vilna_full.json'))
def rects(L,s,e):
    o=[]
    for i in range(s[0],e[0]+1):
        t,b,x0,x1=L[i]; o.append((e[1] if i==e[0] else x0,t,s[1] if i==s[0] else x1,b))
    return o
for p,a,b in [(x.split(':')[0],*map(int,x.split(':')[1:])) for x in sys.argv[1:]]:
    d=D[p]; im=cv2.imread(f'raw/vilna/{p}.jpg'); ov=im.copy(); w=d['gw']
    for r in rects(d['gl'],[w[a][0],w[a][2]],[w[b][0],w[b][1]]): cv2.rectangle(ov,(int(r[0]),int(r[1])),(int(r[2]),int(r[3])),(0,215,255),-1)
    for k,c in(('r',(140,230,140)),('t',(255,190,120))):
        for q in d[k]:
            if a<=q['a'][0]<=b:
                for r in rects(d[k+"l"],q["s"],q["e"]): cv2.rectangle(ov,(int(r[0]),int(r[1])),(int(r[2]),int(r[3])),c if int(q["k"].split(".")[1])%2 else tuple(int(v*.8) for v in c),-1)
    out=np.minimum(im,cv2.addWeighted(im,.45,ov,.55,0)); cv2.imwrite(f'/tmp/s_{p}.png',cv2.resize(out[100:2080,60:1560],None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA))
