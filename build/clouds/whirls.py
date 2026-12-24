# Cut-outs of real hurricanes at six strengths, from the GOES-16 weather satellite (infrared, 2 km), for days without satellite film.
import h5py, numpy as np, cv2, urllib.request, re, os, sys, json, subprocess, datetime as dt
S=os.environ['WORK'] + '/'; REPO=os.path.dirname(os.path.abspath(__file__)).split('/build/')[0] + '/'; B='https://noaa-goes16.s3.amazonaws.com/'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)).replace('clouds', 'earth')); D=json.load(open(S+'stage2/earth/storms.json'))
def track(row):
    u0,n,code=row[3],row[4],row[7]; i=0; v=[]; z=0; m=1
    for ch in code:
        c=ord(ch); c=92 if c==33 else c; d=c-35; more=d>=46; d-=46*more; z+=d*m; m*=46
        if not more: v.append(-(z+1)//2 if z%2 else z//2); z=0; m=1
    a=np.cumsum(np.array(v).reshape(n,3),0); return u0+.25*np.arange(n),a[:,0]/10,a[:,1]/10,a[:,2]*5
# strength wanted, storm, time
PICK=[('Ian',2022,'2022-09-25 18'),('Ian',2022,'2022-09-26 12'),('Ida',2021,'2021-08-28 18'),('Fiona',2022,'2022-09-20 18'),('Laura',2020,'2020-08-26 18'),('Dorian',2019,'2019-09-01 18')]
N=768; HALF=1150.; out=[]
for name,season,when in PICK:
    row=[r for r in D['rows'] if r[0]==name and r[1]==season and r[2]=='NA'][0]; T=dt.datetime.fromisoformat(when+':00'); u=(T-dt.datetime(2000,1,1,12)).total_seconds()/86400; U,la,lo,w=track(row); k=int(np.argmin(abs(U-u))); lat,lon=la[k],lo[k]
    pre=f'ABI-L2-CMIPF/{T:%Y/%j/%H}/'; x=urllib.request.urlopen(B+f'?list-type=2&prefix={pre}OR_ABI-L2-CMIPF-M6C13',timeout=60).read().decode(); key=re.findall('<Key>([^<]+)</Key>',x)[0]; f=S+'dl/goes/'+key.split('/')[-1]
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(B+key,timeout=300).read())
    h=h5py.File(f); c=h['CMI']; raw=c[()].astype(np.float32); q=raw*c.attrs['scale_factor'][0]+c.attrs['add_offset'][0]; q[raw==c.attrs['_FillValue'][0]]=np.nan; p=h['goes_imager_projection'].attrs; H=p['perspective_point_height'][0]+p['semi_major_axis'][0]; a,b=p['semi_major_axis'][0],p['semi_minor_axis'][0]; l0=np.radians(p['longitude_of_projection_origin'][0])
    X=h['x'][()].astype(np.float64)*1.0; Y=h['y'][()].astype(np.float64)
    if abs(X).max()>1: X=X*h['x'].attrs['scale_factor'][0]+h['x'].attrs['add_offset'][0]; Y=Y*h['y'].attrs['scale_factor'][0]+h['y'].attrs['add_offset'][0]
    def look(lat,lon):
        g=(np.arange(N)+.5)/N*2-1; e,n=np.meshgrid(g*HALF,-g*HALF); r=np.hypot(e,n)/6371.; az=np.arctan2(e,n); p1=np.radians(lat); s=np.arcsin(np.sin(p1)*np.cos(r)+np.cos(p1)*np.sin(r)*np.cos(az)); L=np.radians(lon)+np.arctan2(np.sin(az)*np.sin(r)*np.cos(p1),np.cos(r)-np.sin(p1)*np.sin(s))
        pc=np.arctan((b*b/a/a)*np.tan(s)); rc=b/np.sqrt(1-(1-b*b/a/a)*np.cos(pc)**2); sx=H-rc*np.cos(pc)*np.cos(L-l0); sy=-rc*np.cos(pc)*np.sin(L-l0); sz=rc*np.sin(pc); yy=np.arctan(sz/sx); xx=np.arcsin(-sy/np.sqrt(sx*sx+sy*sy+sz*sz)); return cv2.remap(q,((xx-X[0])/(X[1]-X[0])).astype(np.float32),((yy-Y[0])/(Y[1]-Y[0])).astype(np.float32),cv2.INTER_LINEAR,borderValue=np.nan)
    m=look(lat,lon)
    if w[k]>=96:                                      # centre on the eye: the warmest small spot near the best-track position
        g=(np.arange(N)+.5)/N*2-1; e,n=np.meshgrid(g*HALF,-g*HALF); s=cv2.GaussianBlur(np.nan_to_num(m,nan=300),(0,0),3); s[np.hypot(e,n)>70]=0; j=np.unravel_index(np.argmax(s),s.shape); lat+= n[j]/111.2; lon+= e[j]/111.2/np.cos(np.radians(lat)); m=look(lat,lon)
    y=np.maximum(296-np.nan_to_num(m,nan=296)-4,0); low=1-np.exp(-y/8); t=.45*low+.55*np.clip((y-6)/92,0,1)**.85; out.append(t); print(name,when,'wind',w[k],'at',round(lat,2),round(lon,2),'coldest',np.nanmin(m),flush=True)
A=np.vstack([np.hstack(out[:3]),np.hstack(out[3:])]); os.makedirs(REPO+'maps/clouds',exist_ok=True); cv2.imwrite(REPO+'maps/clouds/storms.webp',np.clip(np.rint(A*255),0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]); print(os.path.getsize(REPO+'maps/clouds/storms.webp')//1024,'kB'); cv2.imwrite(S+'work/shots/whirls.png',cv2.resize((A*255).astype(np.uint8),(1152,768),interpolation=cv2.INTER_AREA))
