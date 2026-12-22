import sys,http.server,threading,functools,time
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve(port=8765):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(H,directory='app')); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
class T:
    def __init__(s,w=1366,h=768,touch=False,port=8765):
        s.srv=serve(port); s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path='/usr/bin/google-chrome'); s.c=s.b.new_context(viewport=dict(width=w,height=h),has_touch=touch,accept_downloads=True); s.g=s.c.new_page(); s.err=[]
        s.g.on('pageerror',lambda e:s.err.append('ERR '+str(e)+' '+(e.stack or '')[:400])); s.g.on('console',lambda m:s.err.append(m.type+': '+m.text) if m.type in('error','warning') else None); s.url=f'http://127.0.0.1:{port}/index.html'
    def open(s): s.g.goto(s.url); s.g.wait_for_selector('.sheet',timeout=20000); s.g.wait_for_timeout(500)
    def shot(s,f): s.g.screenshot(path=f)
    def end(s): print('hibak:',s.err); s.b.close(); s.p.stop(); s.srv.shutdown()
