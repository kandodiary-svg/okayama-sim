"""足した板（roadfix.json の kq）のうち、下 3〜30cm に本物の路面・歩道・橋の床がある物（浮いて見える・白線を隠す）を外す: python3 platefloat.py 足す前のND ND SHOWN.npz [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w","/home/claude/tl","/home/claude/tl/rn"]; import surf
TX=lambda i:i*800+400.
O,D,SH=sys.argv[1:4]; import re
J=json.load(open(D+"/roadfix.json")); KO=json.load(open(O+"/roadfix.json"))["kq"]; KQ=J["kq"]; Q=[]; ID=[]
for f,v in KQ.items():
    a=np.array(v,float).reshape(-1,12); n0=len(KO.get(f,[]))//12; assert v[:n0*12]==KO.get(f,[]); a=a[n0:]; ix,iz=map(int,re.search(r"@(-?\d+)_(-?\d+)",f).groups()); c=np.array([TX(ix),0,TX(iz)])
    q=a.reshape(-1,4,3).copy(); q[:,1:]+=q[:,:1]; q*=[.01,.001,.01]; Q.append(q+c); ID+=[(f,n0+k) for k in range(len(a))]
Q=np.vstack(Q)
z=np.load(SH); V=z["v"]; M=z["m"]; K=z["k"]; R=(M<=3)&(K!=5); 
g=[.06,.25,.5,.75,.94]; W=np.array([[(1-a)*(1-b),a*(1-b),a*b,(1-a)*b] for a in g for b in g]); S=np.einsum("wk,qkc->qwc",W,Q); m=len(W); P=S.reshape(-1,3)
bad=np.zeros(len(P),bool); R1=R&((M==1)|(M==0)&(K==0)); R2=R&~R1       # 橋の床・島の色の面は、段の底のことがあるので 10cm まで
for B_,dys in((R1,(.08,.16)),(R2,(.07,))):
    RV=V[B_]; one=np.ones(len(RV),bool)
    for dy in dys: h=surf.near(RV,one,P-[0,dy,0]); bad|=np.abs(np.nan_to_num(h,nan=9))<.045
f=bad.reshape(-1,m).mean(1)
# 両わきの外 0.3m に、板と同じ高さ（歩道なら 30cm 上まで）の面があれば、段の底をふさいでいる正しい板
RV=V[R]; one=np.ones(len(RV),bool); ce=Q.mean(1); t=np.array([.15,.5,.85]); si=[]
for a,b in((0,1),(3,2)):
    e=Q[:,None,a]*(1-t)[None,:,None]+Q[:,None,b]*t[None,:,None]; d=e-ce[:,None]; ab=Q[:,b]-Q[:,a]; nn=np.stack([-ab[:,2],0*ab[:,0],ab[:,0]],1); nn/=np.hypot(nn[:,0],nn[:,2])[:,None]+1e-9; nn*=np.sign((nn*d.mean(1)).sum(1))[:,None]; e=(e+nn[:,None]*.3).reshape(-1,3); ok=np.zeros(len(e),bool)
    for dy in(0,.1,.2,.28): ok|=np.abs(np.nan_to_num(surf.near(RV,one,e+[0,dy,0]),nan=9))<.055
    si.append(ok.reshape(-1,3).mean(1))
good=(si[0]>.5)&(si[1]>.5); print("浮きの候補のうち、両わきと高さが合う",int(((f>.15)&good).sum()),"合わない",int(((f>.15)&~good).sum())); f=np.where(good,0,f)
a_=Q[:,2]-Q[:,0]; b_=Q[:,3]-Q[:,1]; A=.5*np.abs(a_[:,0]*b_[:,2]-a_[:,2]*b_[:,0]); print("足した板",len(Q),"浮いた所がある",int((f>0).sum()),"半分以上",int((f>.5).sum()),"面積",round(float((A*f).sum())),"外す(>15%)",int((f>.15).sum()),round(float(A[f>.15].sum())),"m2 / 全部",round(float(A.sum())))
if "fix" in sys.argv:
    rm={}; [rm.setdefault(a,set()).add(b) for (a,b),x in zip(ID,f) if x>.15]
    for a,b in rm.items(): v=np.array(KQ[a]).reshape(-1,12); KQ[a]=v[[i for i in range(len(v)) if i not in b]].ravel().tolist()
    json.dump(J,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("残り",sum(len(v) for v in KQ.values())//12)
