# From infrared temperatures to a film of clouds: how much of the sky is covered, how high the tops are and where they are heading.
import numpy as np, cv2, os, subprocess
S=os.environ['WORK'] + '/'; HERE=S+'stage2/clouds/'; REPO=os.path.dirname(os.path.abspath(__file__)).split('/build/')[0] + '/'
W,H,FW,FH=1536,768,384,192; lat=90-(np.arange(H)+.5)*180/H; EDGE=71.
kelvin=np.where(np.arange(256)<=176,330-np.arange(256)/2,418-np.arange(256)).astype(np.float32)
def fit(c,w=W,h=H):
    """smaller copy of a picture of counts (0 = not seen)"""
    if c.shape==(h,w): return c.copy()
    hole=c==0
    if not hole.any(): return cv2.resize(c,(w,h),interpolation=cv2.INTER_AREA)
    ok=(~hole).astype(np.float32); a=cv2.resize(c.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA); b=cv2.resize(ok,(w,h),interpolation=cv2.INTER_AREA); return np.where(b>.6,np.clip(a/np.maximum(b,1e-3),1,254),0).astype(np.uint8)
def mend(get,i,n):
    """fill what the satellites missed from the pictures just before and after. get(j): picture j"""
    c=get(i); seen=np.abs(lat)<EDGE; hole=c==0
    if hole[seen].mean()<1e-5: return c
    hole=cv2.dilate(hole.astype(np.uint8),np.ones((13,13),np.uint8))>0; hole&=seen[:,None]; c[hole]=0
    for d in list(range(1,9))+[16,24,32,40]:
        if not hole.any(): break
        s=np.zeros(c.shape,np.float32); w=np.zeros(c.shape,np.float32)
        for j in (i-d,i+d):
            if 0<=j<n: q=get(j); k=(q>0).astype(np.float32); s+=q*k; w+=k
        use=hole&(w>0); c[use]=(s[use]/w[use]).astype(np.uint8); hole&=~use
    return c
def clear_sky(C):
    """C: counts (days, h, w) at one hour of the day. The temperature with no cloud in the way (kelvin), and how much that varies from day to day"""
    C=np.where(C==0,255,C).astype(np.uint8); n=len(C); a,b,c=max(0,round(.03*n)),round(.07*n),round(.15*n); p=np.partition(C,(a,b,c),axis=0); soft=lambda q: cv2.GaussianBlur(q,(0,0),1.1)
    return soft(kelvin[p[b]]),soft(np.clip(kelvin[p[a]]-kelvin[p[c]],0,25))
_land=None
def land():
    global _land
    if _land is None:
        import rasterio; r=rasterio.open(S+'dl/earth/etopo60s.tif'); z=r.read(1,out_shape=(H*2,W*2),resampling=rasterio.enums.Resampling.average); _land=cv2.GaussianBlur((cv2.resize(z.astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)>0).astype(np.float32),(0,0),1.5)
    return _land
def sky(c,ref,spread):
    """share of the sky covered (0..1) and height of the tops in km. Low cloud is only a little colder than the sea, tall cloud very much so."""
    T=kelvin[c]; x=ref-T; lo=2.+1.25*np.maximum(spread-1.5,0); y=np.maximum(x-lo,0); m=cv2.blur(T,(5,5)); rough=np.sqrt(np.maximum(cv2.blur(T*T,(5,5))-m*m,0))
    even=np.clip((rough-.7)/2.,0,1); cold=land()*np.clip((spread-4)/5,0,1); low=(1-np.exp(-y/(6.+.4*spread)))*(1-cold*(1-even)*np.clip(1.5-y/40,0,1))   # a cold snap chills the ground evenly; clouds are uneven
    return .45*low+.55*np.clip((y-6)/92,0,1)**.85,np.clip(x/6.5,0,17)
STILL=None
def poles(a,top):
    """beyond the satellites' reach: the typical clouds of the still map"""
    global STILL
    if STILL is None: m=cv2.resize(cv2.imread(REPO+'maps/earth_clouds/c0.webp',0),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255; q=np.clip((m-.05)/.75,0,1); STILL=q*q*(3-2*q)*.55
    w=np.clip((np.abs(lat)-66.5)/4.3,0,1)[:,None].astype(np.float32); w=w*w*(3-2*w); return a*(1-w)+STILL*w,top*(1-w)+4*w
def drift(a,b):
    """how far clouds move between two pictures: km east and north, on a 1024 x 512 grid"""
    p=48; f=lambda m: cv2.copyMakeBorder((cv2.resize(m,(1024,512),interpolation=cv2.INTER_AREA)*255).astype(np.uint8),0,0,p,p,cv2.BORDER_WRAP)
    d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setUseSpatialPropagation(True); v=d.calc(f(a),f(b),None)[:,p:-p]; la=90-(np.arange(512)+.5)*180/512; deg=360/1024*111.32
    e=v[...,0]*deg*np.cos(np.radians(la))[:,None]; n=-v[...,1]*deg; far=np.hypot(e,n); k=np.minimum(1,520/np.maximum(far,1))*np.clip((70-np.abs(la))/6,0,1)[:,None]   # nothing moves faster than about 170 km/h for long
    return cv2.GaussianBlur((e*k).astype(np.float32),(0,0),2.5),cv2.GaussianBlur((n*k).astype(np.float32),(0,0),2.5)
def follow(f,g):
    """two steps in a row"""
    y,x=np.mgrid[0:512,0:1024].astype(np.float32); la=90-(y+.5)*180/512; deg=360/1024*111.32; X=x+f[0]/(deg*np.maximum(np.cos(np.radians(la)),.15)); Y=y-f[1]/deg; at=lambda m: cv2.remap(cv2.copyMakeBorder(m,0,0,64,64,cv2.BORDER_WRAP),X.astype(np.float32)+64,Y.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return f[0]+at(g[0]),f[1]+at(g[1])
STEP=8.                                            # km of drift for one shade of grey
def picture(a,top,f):
    """one frame of the film: clouds above; below them motion east, motion north, height of the tops, and a black and a white patch to measure the player by"""
    byte=lambda m: np.clip(np.rint(m),0,255).astype(np.uint8); g=lambda m: cv2.GaussianBlur(cv2.resize(m,(FW,FH),interpolation=cv2.INTER_AREA),(0,0),1.2); w=a+.02; t=g(top*w)/g(w); k=np.zeros((FH,FW),np.uint8); k[:,FW//2:]=255
    c=byte(a*255); c=cv2.bilateralFilter(c,5,22,1.3); e,n=(g(f[0]),g(f[1])) if f else (np.zeros((FH,FW)),)*2; return np.vstack([c,np.hstack([byte(128+e/STEP),byte(128+n/STEP),byte(t*15),k])])
def encoder(path,crf=50,speed=2,threads=1,group=4):
    return subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','gray','-s',f'{W}x{H+FH}','-r','4','-i','-','-vf','format=yuv420p','-color_range','pc','-c:v','libvpx-vp9','-crf',str(crf),'-b:v','0','-g',str(group),'-row-mt','1','-threads',str(threads),'-tile-columns','2','-deadline','good','-cpu-used',str(speed),'-lag-in-frames','8',path],stdin=subprocess.PIPE)
