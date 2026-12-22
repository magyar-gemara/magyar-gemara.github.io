# Reads every Vilna scan with tesseract (Hebrew), two layouts per page; output: raw/ocr/<amud>_<psm>.tsv (coordinates x1.6)
import cv2,subprocess,glob,os,sys
from concurrent.futures import ProcessPoolExecutor
def one(a):
    f,psm=a; p=os.path.basename(f)[:-4]; out=f'raw/ocr/{p}_{psm}'
    if os.path.exists(out+'.tsv'): return
    im=cv2.imread(f,0); im=cv2.resize(im,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC)
    t=f'/tmp/o_{p}_{psm}.png'; cv2.imwrite(t,im)
    subprocess.run(['tesseract',t,out,'-l','heb','--psm',str(psm),'tsv'],capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}); os.remove(t)
if __name__=='__main__':
    jobs=[(f,p) for p in (3,11) for f in sorted(glob.glob('raw/vilna/*.jpg'))]
    with ProcessPoolExecutor(2) as ex: list(ex.map(one,jobs))
    print(len(glob.glob('raw/ocr/*.tsv')))
