# How long the great tsunamis took to reach every part of the sea: shortest paths over the real depths (ETOPO), a wave in deep water moving at the square root of gravity x depth.
import os
import json, numpy as np, rasterio, cv2, time, datetime as D
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.ndimage import distance_transform_edt
S=os.environ['WORK'] + '/'; REPO=os.path.dirname(os.path.abspath(__file__)).split('/build/')[0] + '/'
W,H=1024,512; r=rasterio.open(S+'dl/earth/etopo60s.tif'); z=r.read(1,out_shape=(H*4,W*4),resampling=rasterio.enums.Resampling.average).astype(np.float32); z4=z.reshape(H,4,W,4); wet=(z4<0).mean((1,3)); depth=np.where(z4<0,-z4,0).sum((1,3))/np.maximum((z4<0).sum((1,3)),1); sea=wet>.3; depth=np.maximum(depth,15)
v=np.sqrt(9.81*depth)*3.6                                   # km/h
lat=np.radians(90-(np.arange(H)+.5)*180/H); idx=np.arange(W*H).reshape(H,W); rows=[];cols=[];cost=[]
for dy,dx in [(0,1),(1,0),(1,1),(1,-1),(1,2),(1,-2),(2,1),(2,-1),(1,3),(1,-3),(3,1),(3,-1),(2,3),(2,-3),(3,2),(3,-2)]:
    a=idx[:H-dy]; b=np.roll(idx,-dx,1)[dy:]; la=(lat[:H-dy]+lat[dy:])/2; d=np.hypot(dy*180/H*111.195,dx*360/W*111.195*np.cos(la))[:,None]*np.ones((1,W)); ok=sea.ravel()[a]&sea.ravel()[b]
    n=max(abs(dy),abs(dx)); slow=0
    for k in range(n+1):                                    # average slowness along the way, and never across land
        y=np.arange(H-dy)+round(dy*k/n); x=np.round(np.arange(W)+dx*k/n).astype(int)%W; ok&=sea[y][:,x]; slow=slow+(1/v[y][:,x])*(.5 if k in(0,n) else 1)/n
    rows.append(a[ok]); cols.append(b[ok]); cost.append((d*slow)[ok])
G=coo_matrix((np.concatenate(cost),(np.concatenate(rows),np.concatenate(cols))),shape=(W*H,W*H)).tocsr(); print('links',G.nnz)
E=json.load(open(S+'stage2/earth/events.json'))['rows']; iso=lambda u: str(D.datetime(2000,1,1,12)+D.timedelta(days=u))[:10]
WANT=['1707-10-28','1746-10-29','1755-11-01','1868-08-13','1877-05-10','1883-08-27','1896-06-15','1906-01-31','1929-11-18','1933-03-02','1945-11-27','1946-04-01','1952-11-04','1957-03-09','1960-05-22','1964-03-28','1965-02-04','2004-12-26','2006-11-15','2009-09-29','2010-02-27','2011-03-11','2022-01-15','2025-07-29']
A=np.full((5*256,5*512),255,np.uint8); out=[]
def small(m):                                                 # 504 columns go once round the world; four more on each side repeat, so that the edges join
    q=cv2.resize(m,(504,256),interpolation=cv2.INTER_AREA); return np.hstack([q[:,-4:],q,q[:,:4]])
for n,day in enumerate(WANT):
    c=[r for r in E if r[1]=='tsunami' and iso(r[0])==day]
    if not c: print('missing',day); out.append(None); continue
    r=max(c,key=lambda r:(r[6] or 0)); y,x=int((90-r[3])/180*H),int((r[4]+180)/360*W)%W; yy,xx=np.nonzero(sea); d=(yy-y)**2+((np.abs(xx-x)+W//2)%W-W//2)**2*np.cos(np.radians(r[3]))**2; far=d.min(); j=np.argmin(np.where((d<=far+9),-depth[yy,xx]+d*50,1e9)); src=yy[j]*W+xx[j]
    T=dijkstra(G,directed=False,indices=src).reshape(H,W).astype(np.float32); T[~np.isfinite(T)]=99; near=distance_transform_edt(T>98,return_distances=False,return_indices=True); F=T[near[0],near[1]]; A[n//5*256:n//5*256+256,n%5*512:n%5*512+512]=np.clip(np.rint(small(cv2.GaussianBlur(np.pad(F,((0,0),(8,8)),'wrap'),(0,0),1.0)[:,8:-8])*8),0,254); out.append([r[0],r[3],r[4]])
    at=lambda la,lo: round(float(F[int((90-la)/180*H),int((lo+180)/360*W)]),1); print(day,r[7],'| Hilo',at(19.8,-154.9),'Tokyo',at(35,140.5),'San Francisco',at(37.7,-122.8),'Sydney',at(-33.9,151.5),'Colombo',at(6.9,79.6),'Lisbon',at(38.6,-9.6),flush=True)
A[4*256:,4*512:]=np.clip(small(wet.astype(np.float32))*255,0,255)
np.save(S+'stage2/earth/tsunami.npy',A); from PIL import Image; Image.fromarray(A).save(REPO+'maps/tsunami.webp',lossless=True,quality=100,method=6); import os; print(os.path.getsize(REPO+'maps/tsunami.webp')//1024,'kB'); json.dump(out,open('tsunami.json','w'),separators=(',',':')); cv2.imwrite(S+'work/shots/tsunami.png',cv2.resize(A,(1280,640)))
