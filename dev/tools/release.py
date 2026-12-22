# puts the app into the public repository: python3 tools/release.py <repo folder>
# the address of the Google script is in server/url.txt; the version of the service worker is a hash of everything it keeps
import sys,os,shutil,hashlib,re,json
R=os.path.abspath(sys.argv[1]); os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
assert os.path.isdir(R+'/.git')
import subprocess
for f in ['app/sw.js']+['app/js/'+x for x in os.listdir('app/js')]: subprocess.run(['node','--check',f],check=True)   # never release a file that cannot run
for x in os.listdir(R):
    if x!='.git': p=os.path.join(R,x); shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
for x in os.listdir('app'):
    if x=='src': continue
    s=os.path.join('app',x); shutil.copytree(s,os.path.join(R,x)) if os.path.isdir(s) else shutil.copy(s,R)
url=open('server/url.txt').read().strip() if os.path.exists('server/url.txt') else ''
open(R+'/data/server.json','w').write(json.dumps({'url':url}))
sw=open('app/sw.js').read(); shell=eval(re.search(r'const SHELL = (\[.*?\]);',sw,re.S).group(1)); h=hashlib.sha256(sw.encode())
for f in shell:
    if f!='./': h.update(open(os.path.join(R,f),'rb').read())
V='mg-'+h.hexdigest()[:10]; assert sw.count("'mg-dev'")==1; open(R+'/sw.js','w').write(sw.replace("'mg-dev'","'%s'"%V))
D=R+'/dev'; os.makedirs(D+'/tools')
for f in sorted(os.listdir('tools')):
    if f.endswith(('.py','.js','.c')): shutil.copy('tools/'+f,D+'/tools')
shutil.copytree('data',D+'/data'); os.makedirs(D+'/server'); shutil.copy('server/Code.gs',D+'/server')
if url: shutil.copy('server/url.txt',D+'/server')
shutil.copy('dev-README.md',D+'/README.md'); shutil.copy('README.md',R); open(R+'/.nojekyll','w').close()
n=sum(len(f) for r,d,f in os.walk(R) if '/.git' not in r); print(V,'url:',bool(url),'files:',n)
