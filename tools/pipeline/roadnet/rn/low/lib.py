import numpy as np,ctypes,json,sys; sys.path[:0]=['/home/claude/tl','/tmp/rev4/t']
import ln
from collections import Counter,defaultdict
DN='/home/claude/revrepo/data'; DO='/tmp/rev2/old/data'
class Geo:
    def __init__(s,npz):
        import shutil,os; so=f'/tmp/rev4/pt_{os.getpid()}_{id(s)}.so'; shutil.copy('/tmp/rev2/pt.so',so); s.L=ctypes.CDLL(so); os.remove(so)
        z=np.load(npz); s.v=np.ascontiguousarray(z['v'],np.float32); s.m=z['m']; s.c=z['c']; F=ctypes.c_float; mn=s.v.reshape(-1,3).min(0);mx=s.v.reshape(-1,3).max(0)
        s.L.build(s.v.ctypes.data_as(ctypes.c_void_p),s.m.ctypes.data_as(ctypes.c_void_p),len(s.v),F(mn[0]),F(mn[2]),F(mx[0]),F(mx[2]),F(4))
    def q(s,p,lo=-1.5,hi=1.5):
        p=np.ascontiguousarray(p,np.float32); o=np.zeros(len(p),np.uint16); y=np.zeros(len(p),np.float32); F=ctypes.c_float; s.L.query(p.ctypes.data_as(ctypes.c_void_p),len(p),F(lo),F(hi),o.ctypes.data_as(ctypes.c_void_p),y.ctypes.data_as(ctypes.c_void_p)); return o,y
def rs(p,st=1.0):
    p=np.asarray(p,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=np.r_[True,np.diff(d)>1e-6]; p=p[k];d=d[k]
    if len(p)<2 or d[-1]<.05: return p[:1],np.array([[1.,0]]),d[:1]
    n=max(1,int(round(d[-1]/st))); s=np.linspace(0,d[-1],n+1); q=np.stack([np.interp(s,d,p[:,i]) for i in range(3)],1)
    t=np.gradient(q[:,[0,2]],axis=0) if len(q)>1 else np.array([[1.,0]]); t/=np.hypot(*t.T)[:,None]+1e-9; return q,t,s
