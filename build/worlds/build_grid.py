"""Helpers for marsdust.py and marsdust_om.py: averages over cells of 10 by 15 degrees, filling of gaps, and the text code (letter = 35 + 40 x optical depth, up to 80 steps)."""
import numpy as np
def overlap(src_edges,dst_edges,period=None):
    W=np.zeros((len(dst_edges)-1,len(src_edges)-1))
    for i in range(W.shape[0]):
        a,b=sorted(dst_edges[i:i+2])
        for j in range(W.shape[1]):
            c,d=sorted(src_edges[j:j+2])
            for s in ([-period,0,period] if period else [0]):
                W[i,j]+=max(0,min(b,d+s)-max(a,c+s))
    return W
lat_dst=np.arange(90,-91,-10.0)          # +85 .. -85
lon_dst=np.arange(-180,181,15.0)         # centres -172.5 ..
def regrid(x,lat_edges,lon_edges):
    """x (nlat,nlon) with nan=missing -> (18,24), area weighted mean of valid cells"""
    Wy=overlap(np.sin(np.radians(lat_edges)),np.sin(np.radians(lat_dst)))
    Wx=overlap(lon_edges,lon_dst,360)
    ok=np.isfinite(x); v=np.where(ok,x,0)
    n=Wy@v@Wx.T; d=Wy@ok.astype(float)@Wx.T
    return np.where(d>0,n/np.where(d>0,d,1),np.nan)
def fill(c):
    """c (nt,18,24): fill gaps from neighbouring times, then neighbouring longitudes, then latitudes"""
    nt=c.shape[0]; missing=1-np.isfinite(c).mean()
    for t in range(nt):
        m=~np.isfinite(c[t])
        for k in (1,2):
            for o in (t-k,t+k):
                if 0<=o<nt: c[t][m&~np.isfinite(c[t])]=c[o][m&~np.isfinite(c[t])]
    for t in range(nt):
        for i in range(18):
            r=c[t,i]; ok=np.isfinite(r)
            if ok.any() and not ok.all(): c[t,i]=np.interp(np.arange(24),np.where(ok)[0],r[ok],period=24)
        for j in range(24):
            r=c[t,:,j]; ok=np.isfinite(r)
            if not ok.all(): c[t,:,j]=np.interp(np.arange(18),np.where(ok)[0],r[ok])
    return c,missing
def encode(c):
    q=np.minimum(80,np.round(40*np.clip(c,0,None))).astype(int)
    return ''.join(chr(35+v) for v in q.ravel())
def global_mean(c):
    w=np.cos(np.radians(np.arange(85,-86,-10))); return (c.mean(axis=2)*w).sum(axis=1)/w.sum()
