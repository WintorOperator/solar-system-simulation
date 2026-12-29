"""Mars solar longitude (Allison & McEwen 2000, as on the NASA GISS Mars24 algorithm page) and helpers."""
import numpy as np, datetime as dt
SOL=1.02749125
def ls(u):
    d=u+69.2/86400   # TT
    M=np.radians(19.3871+0.52402073*d); fms=270.3871+0.524038496*d
    A=[.0071,.0057,.0039,.0037,.0021,.0020,.0018]; tau=[2.2353,2.7543,1.1177,15.7866,2.1354,2.4694,32.8493]
    phi=[49.409,168.173,191.837,21.736,15.704,95.528,49.095]
    pbs=sum(a*np.cos(np.radians(0.985626*d/t+p)) for a,t,p in zip(A,tau,phi))
    eoc=(10.691+3e-7*d)*np.sin(M)+0.623*np.sin(2*M)+0.050*np.sin(3*M)+0.005*np.sin(4*M)+0.0005*np.sin(5*M)+pbs
    return (fms+eoc)%360
def u_of(*a): return (dt.datetime(*a)-dt.datetime(2000,1,1,12)).total_seconds()/86400
def date_of(u): return dt.datetime(2000,1,1,12)+dt.timedelta(days=float(u))
def u_at_ls(target,lo,hi):
    """first u in [lo,hi] at which Ls passes target"""
    t=np.arange(lo,hi,0.5); v=(ls(t)-target+180)%360-180
    i=np.where((v[:-1]<0)&(v[1:]>=0))[0][0]
    return float(t[i]-v[i]*(t[i+1]-t[i])/(v[i+1]-v[i]))
