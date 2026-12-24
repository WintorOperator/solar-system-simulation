"""OpenMARS MY28-35 (Holmes et al., figshare 24573205, CC BY 4.0) dust column -> marsdust_openmars.json"""
import os,sys,json,subprocess,numpy as np,h5py,fsspec
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from build_marscal import *
from build_grid import *
S=os.environ['WORK']; D=S+'/dl/marsdust/openmars'; os.makedirs(D,exist_ok=True)
T24=u_at_ls(359.98,u_of(1998,7,1),u_of(1998,8,1))
def approx_my(my,l):
    t0=T24+(my-24)*668.6*SOL
    return u_at_ls(l,t0-20,t0+400) if l<180 else u_at_ls(l,t0+250,t0+690)
def job(f):
    name,url=f; out=f'{D}/{name}.npz'
    if os.path.exists(out): return out
    for attempt in range(4):
        try:
            fs=fsspec.filesystem('http',client_kwargs={'trust_env':True})
            with fs.open(url,block_size=2**16,cache_type='blockcache') as fh:
                h=h5py.File(fh,'r')
                t=h['time'][:].astype(float); l=h['Ls'][:].astype(float); my=h['MY'][:]
                u=approx_my(int(my[0]),l[0])+(t-t[0])*SOL
                grid=np.arange(np.floor(u[0])+0.5-10,u[-1]+10,1.0)
                ks=[g for g in np.arange(0.5-3e3,2e4,5.0) if u[0]<=g<=u[-1]]
                times=[];maps=[]
                for g in ks:
                    i=int(np.argmin(np.abs(u-g))); i0=max(0,min(i-6,len(u)-12))
                    tau=h['dustcol'][i0:i0+12].astype(float); ps=h['ps'][i0:i0+12].astype(float)
                    tau[(tau<0)|(tau>50)]=np.nan
                    maps.append(np.nanmean(tau/2.6*610/ps,axis=0)); times.append(g)
                np.savez(out,t=np.array(times),m=np.array(maps),lat=h['lat'][:],lon=h['lon'][:],u0=u[0],u1=u[-1],my=my[0],ls=l[0])
            return out
        except Exception as e:
            err=repr(e)
    return 'FAIL '+name+' '+err[:200]
if __name__=='__main__':
    meta=json.load(open(S+'/dl/marsdust/om_files.json'))
    fl=[(f['name'],f['download_url']) for f in meta if f['name'].startswith('openmars_my') and f['name'].endswith('.nc')]
    with Pool(12) as p:
        res=[]
        for i,r in enumerate(p.imap_unordered(job,fl)):
            res.append(r)
    bad=[r for r in res if r.startswith('FAIL')]
    print(len(fl),'files;',len(bad),'failed',bad[:3])
    d={}
    for r in res:
        if not r.startswith('FAIL'):
            z=np.load(r)
            for t,m in zip(z['t'],z['m']): d[float(t)]=m
            lat,lon=z['lat'],z['lon']
    times=np.arange(min(d),max(d)+1,5.0)
    order=np.argsort(lat); lat=lat[order]
    late=np.arange(-90,91,5.0); lone=np.arange(-182.5,178,5.0)
    c=np.full((len(times),18,24),np.nan)
    for k,t in enumerate(times):
        if float(t) in d: c[k]=regrid(d[float(t)][order],late,lone)
    c,miss=fill(c); gm=global_mean(c)
    gaps=int(sum(float(t) not in d for t in times))
    out={"source":"OpenMARS reanalysis, continuous MY28 to 35 database (Holmes, Lewis, Patel; figshare 24573205, CC BY 4.0). A climate model that assimilates MRO Mars Climate Sounder data; not the Montabone maps. Visible column optical depth divided by 2.6 (Montabone et al. 2015) to 9.3 µm absorption and scaled to 610 Pa, one-sol mean, regridded.",
     "from":round(float(times[0]),4),"step":5,"lat":[int(v) for v in range(85,-86,-10)],"lon":[-172.5+15*i for i in range(24)],"rows":encode(c)}
    json.dump(out,open(S+'/stage2/planets/marsdust_openmars.json','w'),ensure_ascii=False)
    np.save(D+'/gm.npy',np.array([times,gm]))
    print(len(times),'steps, missing steps',gaps,date_of(times[0]),date_of(times[-1]),'max',gm.max(),date_of(times[gm.argmax()]))
