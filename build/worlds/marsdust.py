"""Montabone et al. TES gridded daily maps (PDS4 mgs_tes_atmos_dust-ice, v3.0) -> marsdust.json"""
import os,re,sys,json,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from build_marscal import *
from build_grid import *
S=os.environ['WORK']; D=S+'/dl/marsdust/pds'; os.makedirs(D,exist_ok=True)
B='https://atmos.nmsu.edu/PDS/data/PDS4/mgs_tes_atmos_dust-ice/data_IR_Dust_Optical_Depth_Maps'
def get(url): return subprocess.run(['curl','-sS','-m','90','--retry','3',url],capture_output=True).stdout
files={}
for my in (24,25,26,27):
    for mo in re.findall(r'href="(month_\d+)/"',get(f'{B}/MY{my}/').decode()):
        for f,s in re.findall(r'href="(TES_CDODMAP_IR_MY\d+_SOY(\d+)\.dat)"',get(f'{B}/MY{my}/{mo}/').decode()):
            files[(my,int(s))]=f'{B}/MY{my}/{mo}/{f}'
start={24:u_at_ls(359.98,u_of(1998,7,1),u_of(1998,8,1))}
start[25]=start[24]+668*SOL; start[26]=start[25]+669*SOL; start[27]=start[26]+669*SOL
items=sorted((start[m]+(s-0.5)*SOL,m,s,u) for (m,s),u in files.items())
print(len(items),'daily maps',date_of(items[0][0]),date_of(items[-1][0]),'Ls check MY25 SOY335',ls(start[25]+334.5*SOL))
times=np.arange(np.floor(items[0][0])+0.5,items[-1][0]+0.01,5.0)
U=np.array([i[0] for i in items])
want={}
for k,t in enumerate(times):
    want[k]=[i for i in np.where(np.abs(U-t)<=1.6)[0]]
need=sorted({i for v in want.values() for i in v})
def load(i):
    p=f'{D}/{items[i][1]}_{items[i][2]:03d}.dat'
    if not os.path.exists(p) or os.path.getsize(p)<200000: open(p,'wb').write(get(items[i][3]))
    rows=open(p,'rb').read().decode().split('\n')
    a=np.array([r.split() for r in rows if re.match(r'\s*-?\d',r)],float)
    assert len(a)==3600, (p,len(a))
    g=np.full((60,60),np.nan)
    y=np.round((88.5-a[:,1])/3).astype(int); x=np.round((a[:,0]+180)/6).astype(int)
    v=a[:,5]; g[y,x]=np.where(v<0,np.nan,v)
    return g
with ThreadPoolExecutor(8) as ex: maps=dict(zip(need,ex.map(load,need)))
late=np.arange(90,-91,-3.0); lone=np.arange(-183,178,6.0)
c=np.full((len(times),18,24),np.nan)
for k in range(len(times)):
    if want[k]:
        st=np.array([maps[i] for i in want[k]]); n=np.isfinite(st).sum(0)
        m=np.where(n>0,np.nansum(st,0)/np.maximum(n,1),np.nan)
        c[k]=regrid(m,late,lone)
c,miss=fill(c)
gm=global_mean(c)
out={"source":"Montabone et al. daily gridded column dust optical depth, v3.0, MGS TES (NASA PDS Atmospheres Node, mgs_tes_atmos_dust-ice, doi 10.17189/kwez-jq47). 9.3 µm absorption, normalised to 610 Pa. Regridded; gaps (mostly polar night) filled from neighbouring times and places.",
 "from":round(float(times[0]),4),"step":5,"lat":[int(v) for v in range(85,-86,-10)],"lon":[-172.5+15*i for i in range(24)],"rows":encode(c)}
json.dump(out,open(S+'/stage2/planets/marsdust.json','w'),ensure_ascii=False)
np.save(D+'/gm.npy',np.array([times,gm]))
print(len(times),'steps; filled fraction %.2f'%miss,'max gm',gm.max(),date_of(times[gm.argmax()]),'end',date_of(times[-1]))
