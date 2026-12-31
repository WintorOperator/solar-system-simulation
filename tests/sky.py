# The sky as light really makes it, to check the one the page draws (js/air.js, js/shaders.js). Rays are followed backwards from the eye through the same air, and
# scattered as often as they like: up to 14 times. Slow and exact, where the page is quick and takes short cuts. Same air as in js/air.js, but with all of the haze's
# forward light. Units: 1 = white paper in full sunlight.
# python tests/sky.py 22,8,2,0 40000     heights of the Sun, rays for each number. Needs numpy; about 80 seconds. Prints; tests/sky.json holds the numbers for the tests.
import sys
import numpy as np
from multiprocessing import Pool
R=6371.; TOP=100.; GAS=[.0071,.01376,.0331]; HAZE=[.03066,.03829,.05356]; SOAK=[.0015,.00169,.00201]; OZ=[.002614,.001672,0.]; HG=[8.,1.5]; GR=[.1,.1,.12]
W=np.array([[.0930,.0697,.0446],[.8926,.9226,.9521],[.0144,.0077,.0032]]); G=np.array([[.9569,.9624,.9697],[.5466,.5718,.6154],[-.6358,-.6933,-.7623]])
hg=lambda m,g:(1-g*g)/(4*np.pi*np.maximum(1+g*g-2*g*m,1e-9)**1.5)
def coef(h,c): h=np.maximum(h,0); m=np.exp(-h/HG[1]); g=GAS[c]*np.exp(-h/HG[0]); a=HAZE[c]*m; return g,a,g+a+SOAK[c]*m+OZ[c]*np.maximum(0,1-abs(h-25)/15)
def exits(p,d):
    b=(p*d).sum(-1); r2=(p*p).sum(-1); disc=b*b-(r2-R*R); hit=(disc>0)&(b<0)&(-b-np.sqrt(np.maximum(disc,0))>1e-6); top=-b+np.sqrt(np.maximum(b*b-(r2-(R+TOP)**2),0)); return np.where(hit,-b-np.sqrt(np.maximum(disc,0)),top),hit
def suntable(c,nh=160,nm=500):
    hs=np.linspace(0,1,nh)**2*TOP; T=np.zeros((nh,nm)); mus=[]
    for i,h in enumerate(hs):
        lo=-np.sqrt(h*(2*R+h))/(R+h)+1e-7; mu=lo+(1-lo)*np.linspace(0,1,nm)**2; r=R+h; L=-r*mu+np.sqrt((r*mu)**2+(R+TOP)**2-r*r); x=(np.linspace(0,1,241)[1:]-.5/240)[:,None]; s=L*x; hh=np.sqrt(r*r+s*s+2*r*mu*s)-R; T[i]=np.exp(-(coef(hh,c)[2]*L/240).sum(0))
    return hs,T
def sun(tab,h,mu):
    hs,T=tab; h=np.clip(h,0,TOP); lo=-np.sqrt(h*(2*R+h))/(R+h); f=np.sqrt(np.clip((mu-lo)/(1-lo),0,1))*(T.shape[1]-1); g=np.sqrt(h/TOP)*(T.shape[0]-1); i=np.minimum(f.astype(int),T.shape[1]-2); j=np.minimum(g.astype(int),T.shape[0]-2); a=f-i; b=g-j
    return np.where(mu>lo,(T[j,i]*(1-a)+T[j,i+1]*a)*(1-b)+(T[j+1,i]*(1-a)+T[j+1,i+1]*a)*b,0)
def turn(d,cos,rng):
    f=rng.random(len(d))*2*np.pi; s=np.sqrt(np.maximum(0,1-cos*cos)); z=d; a=np.where(abs(z[:,2:3])<.99,np.array([[0,0,1.]]),np.array([[1.,0,0]])); x=np.cross(a,z); x/=np.linalg.norm(x,axis=1,keepdims=True); y=np.cross(z,x); return x*(s*np.cos(f))[:,None]+y*(s*np.sin(f))[:,None]+z*cos[:,None]
def one(a):
    sh,az,al,c,N,seed=a; rng=np.random.default_rng(seed); tab=TABS[c]; q=np.pi/180; s=np.array([np.cos(sh*q),0,np.sin(sh*q)]); d0=np.array([np.cos(al*q)*np.cos(az*q),np.cos(al*q)*np.sin(az*q),np.sin(al*q)])
    p=np.tile([0,0,R+.002],(N,1)); d=np.tile(d0,(N,1)); w=np.ones(N); L=np.zeros(N); single=0
    for o in range(14):
        far,hit=exits(p,d); K=90; e=np.linspace(0,1,K+1); x=e*e if o==0 else e; u=x[None,:]*far[:,None]; mid=(u[:,1:]+u[:,:-1])/2; b=(p*d).sum(1)[:,None]; r2=(p*p).sum(1)[:,None]; h=np.sqrt(r2+mid*mid+2*b*mid)-R; t=coef(h,c)[2]*np.diff(u,axis=1); C=np.concatenate([np.zeros((N,1)),np.cumsum(t,1)],1); tau=C[:,-1]; P=1-np.exp(-tau); ground=hit&(rng.random(N)>P)
        w=np.where(hit,w,w*P); want=-np.log(1-rng.random(N)*P); i=np.minimum((C<want[:,None]).sum(1)-1,K-1); f=(want-C[np.arange(N),i])/np.maximum(t[np.arange(N),i],1e-30); dist=u[np.arange(N),i]+f*(u[np.arange(N),i+1]-u[np.arange(N),i]); dist=np.where(ground,far,dist); p=p+d*dist[:,None]; r=np.linalg.norm(p,axis=1); n=p/r[:,None]; h=r-R; mu=n@s; T=sun(tab,h,mu)
        g,a1,l=coef(h,c); m=d@s; ph=(g*3/(16*np.pi)*(1+m*m)+a1*sum(W[k,c]*hg(m,G[k,c]) for k in range(3)))/l; add=np.where(ground,GR[c]*np.maximum(mu,0)*T,np.pi*ph*T)*w; L+=add
        if o==0: single=add.mean()
        gas=rng.random(N)<g/(g+a1); k=rng.choice(3,N,p=W[:,c]/W[:,c].sum()); gg=G[k,c]; xi=rng.random(N); ch=(1+gg*gg-((1-gg*gg)/(1-gg+2*gg*xi))**2)/(2*gg); zz=2*(2*rng.random(N)-1); cr=np.cbrt(zz+np.sqrt(zz*zz+1)); cg=cr-1/cr; nd=turn(d,np.where(gas,cg,ch),rng); lam=turn(n,np.sqrt(rng.random(N)),rng); d=np.where(ground[:,None],lam,nd); w=w*np.where(ground,GR[c],(g+a1)/l); p=np.where(ground[:,None],n*(R+.001),p)
        if o>3: live=rng.random(N)<.7; w=np.where(live,w/.7,0)
        keep=w>0; p,d,w=p[keep],d[keep],w[keep]; L0=L[~keep].sum() if o==0 else L0+L[~keep].sum(); L=L[keep]; N=len(w)
        if not N: break
    return (L0+L.sum())/a[4],single
TABS=[suntable(c) for c in range(3)]
if __name__=='__main__':
    suns=[float(x) for x in sys.argv[1].split(',')]; N=int(sys.argv[2]); jobs=[(s,az,al,c,N,hash((s,az,al,c))%2**31) for s in suns for az in (0,30,90,180) for al in (1.5,4,10,30,80) for c in range(3)]
    with Pool(4) as P: r=P.map(one,jobs,chunksize=2)
    out={}
    for j,(v,g) in zip(jobs,r): out.setdefault(f'{j[0]}|{j[1]}|{j[2]}',[]).append(v)
    for k,v in out.items(): print(k,' '.join(f'{x:.3e}' for x in v))
