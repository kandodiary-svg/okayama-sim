"""つなぎ線の一番きつい所の半径（audit.py と同じ数え方）"""
import numpy as np
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def crv(p,st=1.0):
    d=al(p); T_=d[-1]
    if T_<2: return 9e9
    m=0
    for a,b in((0,T_),(.35,T_),(0,T_-.35)):   # 点検（audit.py）と同じ数え方。始めの位置を少し変えても足りるように
        n=max(2,int((b-a)/st)+1); q=np.linspace(a,b,n); x=np.stack([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,2])],1); g=np.gradient(x,axis=0); h=np.arctan2(g[:,1],g[:,0]); c=np.zeros(n); c[:-1]=np.abs((np.diff(h)+np.pi)%(2*np.pi)-np.pi); w=c.copy(); w[1:-1]=(c[:-2]+c[1:-1]+c[2:])/3; m=max(m,w.max())
    return 1/max(m,1e-4)
