"""国道2号の側道で、内側の車線が高架の坂の中を通る所: 内側を使わない車線にし、外側の車線へ入る線・出る線を足す: python3 innerna.py DATA"""
import sys,json,numpy as np; D=sys.argv[1]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln; from lnio import save
T=ln.load(D); L,C=T["lanes"],T["conns"]; J=json.load(open(D+"/traffic.json")); n=len(L); new={}; hv={(c["a"],c["b"]) for c in C}
OFF=[23522,44231,44233,38045,38047,38049,39104]
ADD=[(23520,23523,1,35286),(23523,23524,0,38405),(44229,44232,1,26574),(44234,44235,0,31270),(38043,38046,1,17039),(38050,38051,0,24812),(39105,39106,0,6157)]
for i in OFF: J["lanes"][i]["na"]=1
CUT={23520:22.}   # 次の車線へ移る長さを取るため、終わりを短くする
for i,k in CUT.items():
    p=L[i]["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; e=d[-1]-k; q=np.vstack([p[d<e-.3],[[np.interp(e,d,p[:,c]) for c in range(3)]]]); L[i]["p"]=q; new[("lanes",i)]=q; assert not L[i].get("sig")
    for c_ in [c_ for c_,c in enumerate(C) if c["a"]==i]: r=C[c_]["p"]; new[("conns",c_)]=np.vstack([q[-1:],p[d>e+.3][:-1],r])
def herm(p,q,tp,tq):
    d=np.hypot(*(q-p)[[0,2]]); s=np.linspace(0,1,max(6,int(d/1.5)))[:,None]; h=(2*s**3-3*s**2+1)*p+(s**3-2*s**2+s)*tp*d+(-2*s**3+3*s**2)*q+(s**3-s**2)*tq*d; h[:,1]=(p[1]+(q[1]-p[1])*s[:,0]); return h
for a,b,mg,like in ADD:
    assert (a,b) not in hv; p,q=L[a]["p"],L[b]["p"]; u=lambda v:v/(np.hypot(v[0],v[2])+1e-9); t0=u(p[-1]-p[-2]); t1=u(q[1]-q[0]); t0[1]=t1[1]=0; c={k:v for k,v in J["conns"][like].items() if k not in("o","m","a","b","na","bs","w","mg")}; c.update(a=a,b=b,k="s",o=0,m=0)
    if mg: c["mg"]=1
    h=herm(p[-1],q[0],t0,t1); J["conns"].append(c); new[("conns",len(J["conns"])-1)]=h; print(a,"→",b,"長さ",round(float(np.hypot(*np.diff(h[:,[0,2]],axis=0).T).sum()),1),"番号",n+len(J["conns"])-1)
save(D,J,new); print("使わない車線",OFF)
