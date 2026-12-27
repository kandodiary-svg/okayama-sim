"""前に見えていた白線が、新しい版で隠れた所: python3 lost.py OLD.npz NEW.npz"""
import sys,numpy as np; sys.path[:0]=['/tmp/w']; import surf
from collections import defaultdict
VO,MO,KO=surf.load(sys.argv[1]); A=VO[MO==4].astype(np.float64); W=np.array([[1/3]*3,[.7,.2,.1],[.1,.7,.2],[.2,.1,.7]]); P=(A[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3); e=A[:,1]-A[:,0]; f=A[:,2]-A[:,0]; ar=np.repeat(abs(e[:,0]*f[:,2]-e[:,2]*f[:,0])/8,4)
src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
def mx(V,m,P): g=dict(R=V[m].astype(np.float64),P=P,np=np); exec(src,g); return g["mx"]
h0=mx(VO,(MO<=3),P); vis0=h0<.05
VN,MN,KN=surf.load(sys.argv[2]); k=vis0; Q=P[k]; w=ar[k]
hm=mx(VN,MN==4,Q); hr=mx(VN,MN<=3,Q); gone=hm<-1.3; hid=(hr>np.maximum(hm,-1.3)+.04)&~gone
print('前に見えた m2',round(w.sum()),'白線が無い',round(w[gone].sum(),1),'隠れた',round(w[hid].sum(),1)); h5=mx(VN,(MN<=3)&(KN==5),Q); print('  うち板の下',round(w[hid&(h5>hr-.01)].sum(),1))
D=defaultdict(float)
for q,x in zip(Q[hid],w[hid]): D[int(q[0]//40*40+20),int(q[2]//40*40+20)]+=x
print(sorted(((round(v,1),k) for k,v in D.items()),reverse=True)[:16]); np.save('/tmp/w/lostP.npy',Q[hid])
D=defaultdict(float)
for q,x in zip(Q[gone],w[gone]): D[int(q[0]//40*40+20),int(q[2]//40*40+20)]+=x
print('無い',len(D),sorted(((round(v,1),k) for k,v in D.items()),reverse=True)[:10]); np.save('/tmp/w/goneP.npy',Q[gone])
