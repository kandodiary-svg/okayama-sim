"""白線（主に横断歩道）の下に路面が無い所（上下線の間のすき間など）へ、舗装の帯を足す: python3 gapmark.py DATA SHOWN.npz [fix]"""
import sys,json,numpy as np; _a=sys.argv; src=open("/home/claude/tl/rn/markshown.py").read().split('e=(A[:,1]-A[:,0])')[0]; sys.argv=["x",_a[2]]; exec(src)
a=mx.reshape(-1,3); none=(a<-1e8).all(1)&(np.abs(near.reshape(-1,3)).min(1)>1.0); Q=A[none]; c=Q.mean(1); print("路面の無い白線の三角形",len(Q))
from collections import defaultdict; g=defaultdict(list); [g[(int(x//1.5),int(z_//1.5))].append(i) for i,(x,_,z_) in enumerate(c)]; lab=np.full(len(c),-1); n=0
for i in range(len(c)):
    if lab[i]>=0: continue
    st=[i]; lab[i]=n
    while st:
        k=st.pop(); X,Z=int(c[k,0]//1.5),int(c[k,2]//1.5)
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                for m in g.get((X+dx,Z+dz),[]):
                    if lab[m]<0 and abs(c[m,1]-c[k,1])<.5: lab[m]=n; st.append(m)
    n+=1
F=json.load(open(_a[1]+"/roadfix.json")); ad=0; ar=0
for k in range(n):
    p=Q[lab==k].reshape(-1,3); xy=p[:,[0,2]]; m=xy.mean(0); u,s,vt=np.linalg.svd(xy-m,full_matrices=False); t=(xy-m)@vt.T; L0,L1=t[:,0].min()-.6,t[:,0].max()+.6; w0,w1=t[:,1].min()-.3,t[:,1].max()+.3
    if L1-L0<1.6 and w1-w0<1.6: continue
    y=np.polyfit(t[:,0],p[:,1],1) if np.ptp(t[:,0])>1 else [0,p[:,1].mean()]; nw=max(1,int(np.ceil((w1-w0)/3.0))); wc=[(w0+w1)/2] if nw==1 else np.linspace(w0+1.5,w1-1.5,nw)
    for o_ in wc:
        r=[]
        for s_ in np.linspace(L0,L1,max(2,int((L1-L0)/2.5)+1)): q=m+vt[0]*s_+vt[1]*o_; r+=[round(float(q[0]),2),round(float(np.polyval(y,s_))-.04,2),round(float(q[1]),2)]
        F["files"].setdefault(f"road@{int(m[0]//800)}_{int(m[1]//800)}",[]).append(r); ad+=1
print("かたまり",n,"足した帯",ad)
if len(_a)>3: json.dump(F,open(_a[1]+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
