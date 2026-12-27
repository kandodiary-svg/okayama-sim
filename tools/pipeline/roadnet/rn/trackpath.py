"""端が動いた後の、元の道すじ: 公開中の車線の残り + 公開中の線 + 公開中の車線の頭"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import lnio
al=lnio.al; hy=lambda a,b:float(np.hypot(a[0]-b[0],a[2]-b[2]))
def rs(p,n): s=al(p); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def cutp(p,x):                       # p の上で x にいちばん近い道のり
    s=al(p); a,b=p[:-1],p[1:]; d=(b-a)[:,[0,2]]; t=(((x-a)[:,[0,2]]*d).sum(1)/((d**2).sum(1)+1e-12)).clip(0,1); q=a+(b-a)*t[:,None]; e=np.hypot(q[:,0]-x[0],q[:,2]-x[2]); i=int(e.argmin()); return s[i]+t[i]*(s[i+1]-s[i]),e[i]
def sub(p,u,v):
    s=al(p); u=max(0,u); v=min(s[-1],v); k=(s>u+.05)&(s<v-.05); f=lambda t:np.array([np.interp(t,s,p[:,j]) for j in range(3)]); return np.vstack([f(u),p[k],f(v)])
def track(la,p,lb,e0,e1):
    if hy(p[0],e0)<.6 and hy(p[-1],e1)<.6: t=np.linspace(0,1,len(p))[:,None]; return p+(e0-p[0])*(1-t)+(e1-p[-1])*t
    nl=al(la)[-1]; s0,_=cutp(la,e0); s1,_=cutp(lb,e1); head=sub(la,s0,nl) if hy(p[0],e0)>=.6 and s0<nl-.3 else None; tail=sub(lb,0,s1) if hy(p[-1],e1)>=.6 and s1>.3 else None
    z=np.vstack([x for x in(head,p[1:] if head is not None else p,tail[1:] if tail is not None else None) if x is not None]); off0,off1=e0-z[0],e1-z[-1]; T=al(z); g=lambda x:np.clip(1-x/8,0,1)[:,None]; z=z+off0*g(T)+off1*g(T[-1]-T); z=rs(z,max(6,int(al(z)[-1]/.5)+2))
    for _ in range(3): y=z.copy(); y[1:-1]=(z[:-2]+2*z[1:-1]+z[2:])/4; z=y
    return z
