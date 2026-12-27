"""車線に沿った床版（lift.json の decks）の、路面の上に出る薄茶色の側面と端を調べ、消すか舗装の坂にする: python3 deckside.py LIFT.json SHOWN.npz [fix]
s: 区間ごとに 左・右、最後に 始まり・終わり。0=今までどおり（板の側面） 1=描かない 2..=舗装の坂で (値-2)cm 下の路面へ。x: 描かない区間（下の路面が床版と同じ高さ）"""
import sys,json,numpy as np
J=json.load(open(sys.argv[1])); D=J["decks"]; z=np.load(sys.argv[2]); V=z["v"]; M=z["m"]; K=z["k"]
src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
def near(mask,P): g=dict(R=V[mask].astype(np.float64),P=P,np=np); exec(src,g); n=g["near"]; return np.where(np.abs(n)<1e8,n,np.nan)
S=[];C=[]
for k,q in enumerate(D):
    a=np.array(q["p"],float).reshape(-1,3); n=len(a)
    if n<2 or q.get("t"): continue
    if q.get("g") and not q.get("z") and all(a[i,1]-g<1.8 for i,g in enumerate(q["g"])): continue
    i0=np.maximum(0,np.arange(n)-1); i1=np.minimum(n-1,np.arange(n)+1); t=a[i1][:,[0,2]]-a[i0][:,[0,2]]; t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]
    hw=np.array(q["w"],float) if q.get("w") else np.full(n,q.get("hw") or 1.9); L=a+np.c_[-t[:,1]*hw,np.full(n,.02),t[:,0]*hw]; R=a+np.c_[t[:,1]*hw,np.full(n,.02),-t[:,0]*hw]
    for i in range(n-1):
        for u in(.15,.5,.85):
            l=L[i]*(1-u)+L[i+1]*u; r=R[i]*(1-u)+R[i+1]*u; w=(l-r)/max(np.hypot(l[0]-r[0],l[2]-r[2]),.1); w[1]=0
            for o in(.25,.8): S.append((k,i,0,*(l+w*o))); S.append((k,i,1,*(r-w*o)))
            for v in(.08,.35,.65,.92): C.append((k,i,*(l*v+r*(1-v))))
    for e,(i,s) in enumerate(((0,-1),(n-1,1))):
        for v in(.1,.35,.65,.9):
            for o in(.25,.8): p=L[i]*v+R[i]*(1-v); p[[0,2]]+=t[i]*s*o; S.append((k,n-1,e,*p))
S=np.array(S);C=np.array(C); al=M<=3; hs=near(al,S[:,3:]); hc=near(al&(K!=2),C[:,2:]); print("床版",len(D),"側面の点",len(S),"面の点",len(C))
from collections import defaultdict
A=defaultdict(list);B=defaultdict(list)
for q,h in zip(S,hs): A[tuple(int(v) for v in q[:3])].append(h)
for q,h in zip(C,hc): B[(int(q[0]),int(q[1]))].append(h)
x={k for k,h in B.items() if not np.isnan(h).any() and min(h)>-.05 and max(h)<.3}
nn=[0,0,0]; out={}
for (k,i,s),h in A.items():
    h=np.array(h); v=0
    if np.isnan(h).mean()<=.34:
        m=np.nanmedian(h); lo=np.nanmin(h)
        if m>-.6 and lo>-.9: v=1 if m>-.03 else 2+int(round(-100*m))
    out[k,i,s]=v; nn[0 if v==0 else 1 if v==1 else 2]+=1
print("側面: 今までどおり、描かない、坂",nn,"描かない区間",len(x),"/",len(B))
b=[(-2,-621),(3,-623)]; print([ (kk,out[kk]) for kk in out if abs(np.array(D[kk[0]]["p"]).reshape(-1,3)[min(kk[1],len(D[kk[0]]["p"])//3-1)][[0,2]]-[0,-622]).max()<10][:20])
if "fix" in sys.argv:
    for k,q in enumerate(D):
        n=len(q["p"])//3; q.pop("s",None); q.pop("x",None)
        s=[out.get((k,i,e),0) for i in range(n) for e in(0,1)]
        if any(s): q["s"]=s
        y=[1 if (k,i) in x else 0 for i in range(n-1)]
        if any(y): q["x"]=y
    json.dump(J,open(sys.argv[1],"w"),ensure_ascii=False,separators=(",",":"))
