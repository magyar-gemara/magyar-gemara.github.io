# the approved first Mishna (glosses, joined words, bubbles) as the starting content, and the shared base rules
import json,re,unicodedata
T=json.load(open('data/taanit.json')); W=T['amudim'][0]['w']; N=lambda s:unicodedata.normalize('NFC',s)
E=['A Mishna kérdezi, hogy mikortól kezdjük mondani az esőt kérő imát a Smone Eszré imában.','Rabbi Eliezer véleménye, hogy a Sátoros ünnep első napjától.','Rabbi Jehosua véleménye, hogy Smini Acerettől – a Sátoros ünnep utolsó napjától.','Rabbi Jehosua megkérdezte: mivel az eső rossz jel – átok – az ünnep alatt, miért említse az ember?','Rabbi Eliezer válaszolta neki: én sem mondtam, hogy kérjenek – a parnasza (megélhetés) kérő részben –, hanem csak hogy említsék meg, hogy az Örökkévaló fújatja a szelet és hozza az esőt a megfelelő időben.','Rabbi Jehosua válaszolta neki: ha így van, ahogy mondod – hogy csak említeni kell, hogy Ő fújatja a szelet és hozza az esőt –, akkor kelljen mindig mondani.']
U=[(1,'mikortól'),(1,'említik'),(2,'az eső hatalmát'),0,(1,''),(1,''),(1,'mondja'),(5,'az ünnep első napjától'),1,(1,''),(1,''),(1,'mondja'),(5,'az ünnep utolsó napjától'),2,(1,'mondta'),(1,'neki'),(1,''),(1,''),(4,'az eső nem más, mint'),(2,'átok jele'),(1,'az ünnepkor'),(3,'miért említse'),3,(1,'mondta'),(1,'neki'),(1,''),(1,''),(3,'én se'),(1,'mondtam'),(1,'hogy kérje'),(1,'hanem csak'),(1,'említse, hogy'),(2,'fújatja a szelet'),(2,'és hozza az esőt'),(1,'az idejében'),4,(1,'mondta'),(1,'neki'),(2,'ha így van'),(3,'akkor mindig említse'),5]
i=1; c={}
for u in U:
    if isinstance(u,int): c[f'n.m{u+1}']={'a':i-1,'x':E[u],'s':1}; continue
    n,g=u
    if g: c[f'g.{i}']=g
    for k in range(1,n): c[f'j.{i+k}']=1
    i+=n
assert i==58,i
json.dump({'bavli/taanit/2a':c},open('app/data/taanit.start.json','w'),ensure_ascii=False,indent=0)
json.dump({'t':{N('רַבִּי'):'rabbi',N("ה'"):'Hashem'},'names':json.load(open('data/names.json')),'titles':[N(x) for x in ('רַבִּי','רַב','רַבָּן','מָר','בֶּן','בַּר','רַבָּה בַּר')]},open('app/data/rules.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(T,open('app/data/taanit.json','w'),ensure_ascii=False,separators=(',',':'))
print(W[1:6],W[50:60],len(c))
