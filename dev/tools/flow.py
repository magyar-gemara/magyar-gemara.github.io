import sys; sys.path.insert(0,'tools')
from shot import T
from PIL import Image
t=T(); t.open(); g=t.g; ev=g.evaluate; n=[0]
def s(): n[0]+=1; g.wait_for_timeout(250); t.shot(f'/tmp/f{n[0]}.png')
W=lambda i:f'.w[data-w="{i}"]'
U=lambda i:f'.u[data-i="{i}"] .hu'
# 1 select a word, open a letter
g.click(W(59)); g.wait_for_timeout(150); g.click('#dock [data-act=let][data-i="1"]'); s()
# 2 vowel change and undo
b=ev("document.querySelector('.w[data-w=\"59\"]').innerText"); g.click('#dock .pal button >> nth=1'); g.wait_for_timeout(100); a=ev("document.querySelector('.w[data-w=\"59\"]').innerText"); g.click('#bundo'); g.wait_for_timeout(100); c=ev("document.querySelector('.w[data-w=\"59\"]').innerText"); print('pont',repr(b),repr(a),repr(c)); assert a!=b and b==c
# 3 translate with Enter, joining on the way
g.click(U(58)); g.keyboard.type('nem'); g.keyboard.press('Enter'); g.keyboard.type('kérjük'); g.keyboard.press('Enter'); g.wait_for_timeout(80)
g.click('#dock [data-act=joinn]'); g.wait_for_timeout(80); g.keyboard.type('az esőt'); s(); g.keyboard.press('Enter'); g.keyboard.type('csak'); g.keyboard.press('Enter'); g.keyboard.type('közel'); g.keyboard.press('Enter'); g.keyboard.type('az esőzéshez'); g.keyboard.press('Enter'); g.wait_for_timeout(150)
print('kovetkezo mezo',ev("document.activeElement.id+' '+document.activeElement.closest('.u').querySelector('.w').innerText"))
g.keyboard.press('Escape'); print('egysegek',ev("[58,59,60,62,63,64].map(i=>{const u=document.querySelector('.u[data-i=\"'+i+'\"]');return u?u.innerText.replace(/\\n+/g,' '):null})"))
# 4 bubble
g.click(W(64)); g.click('#dock [data-act=bubble]'); g.keyboard.type('A Mishna szerint csak akkor kérjük az esőt, amikor már közel van az esős évszak ideje.'); s(); g.keyboard.press('Enter'); g.wait_for_timeout(100); print('buborek',ev("[...document.querySelectorAll('.e')].length"))
# 5 transliteration everywhere
g.click(W(57)); g.fill('#trin','mázkír'); g.keyboard.press('Enter'); g.wait_for_timeout(150); print('mindenhol',ev("[...document.querySelectorAll('.w')].filter(w=>w.innerText.includes('mázkír')).length"),ev("Page.count.get(Page.bare(Page.am['2a'].w[57]))"))
g.click('#bundo'); g.wait_for_timeout(100); print('vissza',ev("[...document.querySelectorAll('.w')].filter(w=>w.innerText.includes('mázkír')).length"))
# 6 helper proposes
g.click('#bmenu'); g.click('[data-tab=who]'); s(); g.click('[data-act=user][data-u=proba]'); g.wait_for_timeout(300)
g.click(U(25)); g.keyboard.press('Control+A'); g.keyboard.type('az eső csupán'); g.keyboard.press('Tab'); g.keyboard.press('Escape'); g.click(W(21)); g.click('#dock [data-act=tick]'); g.fill('#cmin','Szerintem ez így jó.'); g.keyboard.press('Enter'); g.click(W(2)); g.click('#dock [data-act=joinn]'); g.wait_for_timeout(100); g.click('.e[data-n=m2]'); g.keyboard.press('Control+A'); g.keyboard.type('Rabbi Eliezer szerint a Sátoros ünnep első napjától.'); g.keyboard.press('Enter'); g.click(W(1)); g.fill('#trin','méémoszáj'); g.keyboard.press('Enter'); s()
print('segito latja',ev("App.groups().map(x=>[x.u,x.part,x.w??x.form])"))
g.click('#as button'); g.wait_for_timeout(300); g.click(W(26)); s()
g.click('#bmenu'); g.click('[data-tab=props]'); s()
print('javaslat',ev("App.groups().length")); g.click('#panel [data-act=yes] >> nth=1'); g.wait_for_timeout(150); g.click('#panel [data-act=no] >> nth=0'); g.wait_for_timeout(150); print('marad',ev("App.groups().map(x=>[x.part,x.w??x.form])")); g.click('#panel [data-act=shut]')
g.click(W(21)); g.wait_for_timeout(100); s()
# 7 reload keeps everything
g.wait_for_timeout(500); t.open(); print('ujratoltes',ev("[58,59,60,62,63,64].map(i=>{const u=document.querySelector('.u[data-i=\"'+i+'\"]');return u?u.innerText.replace(/\\n+/g,' '):null})"),ev("App.groups().length"))
t.end()
ims=[Image.open(f'/tmp/f{i}.png').convert('RGB') for i in range(1,n[0]+1)]; w,h=ims[0].size
o=Image.new('RGB',(w*2+10,(h+10)*((len(ims)+1)//2)),'red')
for k,i in enumerate(ims): o.paste(i,((k%2)*(w+10),(k//2)*(h+10)))
o.resize((o.width*2//3,o.height*2//3)).save('/tmp/flow.png'); print(len(ims))
