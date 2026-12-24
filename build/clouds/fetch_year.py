# One year of NOAA's global infrared mosaic (GMGSI), every 3 hours, averaged onto a plain latitude-longitude grid.
import h5py, numpy as np, io, sys, re, os, time, urllib.request, datetime as dt, concurrent.futures as cf, multiprocessing as mp
B='https://noaa-gmgsi-pds.s3.amazonaws.com/'; OUT=os.environ['WORK'] + '/stage2/clouds/'
START=dt.date(2025,12,23); DAYS=366; W,H=2048,1024; TOP=9999
FILE=OUT+'year.u8'
def get(u,n=4):
    for k in range(n):
        try: return urllib.request.urlopen(u,timeout=90).read()
        except Exception as e:
            if k==n-1: raise
            time.sleep(1.5*(k+1))
_lat=_edges=None
def grid(buf):
    """infrared counts on the page's grid: 0 = nothing seen, otherwise 1..254 (cold is high)"""
    f=h5py.File(io.BytesIO(buf)); a=f['data'][0].astype(np.float32); y=f['lat'][:,0].astype(np.float64)
    a=np.concatenate([a,(a[:,-1:]+a[:,:1])/2],1)                  # 5000 columns go once round; the file leaves the last one out
    ok=((a>1)&(a<254.5)).astype(np.float32); a*=ok; n=a.shape[1]; d=360/n
    # columns: column j covers -180 + d(j-.5) .. -180 + d(j+.5)
    def bins(m,edges,x0,step,axis):
        c=np.concatenate([np.zeros_like(np.take(m,[0],axis)),np.cumsum(m,axis,dtype=np.float64)],axis); q=(edges-x0)/step
        lo=np.floor(q).astype(int); t=q-lo; hi=np.clip(lo+1,0,m.shape[axis]); lo=np.clip(lo,0,m.shape[axis]); sh=[1,1]; sh[axis]=-1; t=t.reshape(sh)
        v=np.take(c,lo,axis)*(1-t)+np.take(c,hi,axis)*t; return np.diff(v,axis=axis)
    roll=lambda m: np.concatenate([m,m[:,:3]],1)
    ex=-180+np.arange(W+1)*360/W; A=bins(roll(a),ex,-180-d/2,d,1); K=bins(roll(ok),ex,-180-d/2,d,1)
    # (the half cell before -180 belongs to the last column; its share is a tenth of a pixel and is left out)
    merc=lambda la: np.log(np.tan(np.pi/4+np.radians(la)/2)); my=merc(y); step=(my[-1]-my[0])/(len(y)-1); ey=np.clip(90-np.arange(H+1)*180/H,-89.9,89.9); q=(merc(ey)-my[0])/step+.5
    def rows(m):
        c=np.concatenate([np.zeros((1,W)),np.cumsum(m,0)],0); qq=np.clip(q,0,len(y)); lo=np.minimum(np.floor(qq).astype(int),len(y)-1); t=(qq-lo)[:,None]; v=c[lo]*(1-t)+c[lo+1]*t; return np.diff(v,axis=0)
    A,K=rows(A),rows(K); full=np.maximum(np.diff(np.clip(q,0,len(y))),1e-9)[:,None]*(n/W); out=np.where(K>.35*full,A/np.maximum(K,1e-6),0); return np.clip(np.rint(out),0,254).astype(np.uint8)
def day(i):
    d=START+dt.timedelta(days=i); mm=np.memmap(FILE,np.uint8,'r+',shape=(DAYS*8,H,W)); done=0; notes=[]
    try: ks=re.findall('<Key>([^<]+)</Key>',get(B+f'?list-type=2&prefix=GMGSI_LW/{d:%Y/%m/%d}/').decode())
    except Exception as e: return i,0,[str(e)[:80]]
    by={int(k.split('/')[4]):k for k in ks if 'COMPLIR' in k}
    def load(h):
        for g in (h,h+1,h-1):
            if g in by:
                try: return h,g,get(B+by[g])
                except Exception as e: notes.append(f'{d} {g}: {str(e)[:60]}')
        return h,None,None
    with cf.ThreadPoolExecutor(4) as ex:
        for h,g,buf in ex.map(load,range(0,24,3)):
            if buf is None: notes.append(f'{d} {h:02d} none'); continue
            try: mm[i*8+h//3]=grid(buf); done+=1
            except Exception as e: notes.append(f'{d} {h:02d}: {str(e)[:80]}')
            if g!=h: notes.append(f'{d} {h:02d} used {g:02d}')
    return i,done,notes
if __name__=='__main__':
    if not os.path.exists(FILE): np.memmap(FILE,np.uint8,'w+',shape=(DAYS*8,H,W)).flush()
    if len(sys.argv)>1: print(day(int(sys.argv[1]))); sys.exit()
    t=time.time(); n=0; log=open(OUT+'fetch.log','w')
    with mp.Pool(4) as p:
        for k,(i,done,notes) in enumerate(p.imap_unordered(day,range(DAYS)),1):
            n+=done; [log.write(q+'\n') for q in notes]; log.flush()
            if k%30==0: print(k,'days',n,'pictures',round(time.time()-t),'s',flush=True)
    print('done',n,round(time.time()-t))
