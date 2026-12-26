"""OSM で段が違う（立体交差の）大きな道どうしなのに、今のデータでは同じ高さで交わる所"""
import pickle,sys,numpy as np
sys.path.insert(0,"rn"); from collections import defaultdict,Counter
G=pickle.load(open(sys.argv[1] if len(sys.argv)>1 else "g6.pkl","rb")); E=G.E
lay=lambda e:int(float((e["tags"].get("layer") or ("1" if e["tags"].get("bridge") not in(None,"no") else "-1" if e["tags"].get("tunnel") not in(None,"no") else "0")).split(";")[0]))
cell=defaultdict(list); S=[]
for i,e in enumerate(E):
    p=e["xy"]
    for k in range(len(p)-1):
        a,b=p[k],p[k+1]; j=len(S); S.append((i,a,b))
        for u in range(int(min(a[0],b[0])//25),int(max(a[0],b[0])//25)+1):
            for v in range(int(min(a[1],b[1])//25),int(max(a[1],b[1])//25)+1): cell[(u,v)].append(j)
R={}
LP=defaultdict(list)
for l in G.L: LP[l["d"]>>1].append(l)
def yat(i,p):
    b=None
    for l in LP.get(i,[]):
        d=np.hypot(*(l["p"]-p).T); k=int(d.argmin()); 
        if b is None or d[k]<b[0]: b=(d[k],l["y"][k])
    return b[1] if b and b[0]<25 else None
for J in cell.values():
    for x in range(len(J)):
        for y in range(x):
            i,a,b=S[J[x]]; j,c,d=S[J[y]]
            if i==j or (min(i,j),max(i,j),1) in R: continue
            if len({E[i]["n0"],E[i]["n1"]}&{E[j]["n0"],E[j]["n1"]}): continue
            r=b-a;s=d-c;den=r[0]*s[1]-r[1]*s[0]
            if abs(den)<1e-9: continue
            t=((c-a)[0]*s[1]-(c-a)[1]*s[0])/den;u=((c-a)[0]*r[1]-(c-a)[1]*r[0])/den
            if 0<t<1 and 0<u<1: R[(min(i,j),max(i,j),1)]=a+r*t
g=defaultdict(list); st=Counter()
for (i,j,_),p in R.items():
    a,b=lay(E[i]),lay(E[j]); ya,yb=yat(i,p),yat(j,p)
    if ya is None or yb is None: st["線なし"]+=1; continue
    hi=i if a>b else j; dy=(ya-yb)*(1 if a>b else -1) if a!=b else abs(ya-yb)
    st[("同じ段" if a==b else "段違い", "差が4m以上" if dy>=4 else "差が2.4〜4m" if dy>=2.4 else "差が2.4m未満",min(E[i]["rank"],E[j]["rank"])>=2)]+=1
    if a!=b and dy<4: g[(round(p[0]/70),round(p[1]/70))].append((round(float(dy),1),E[hi]["tags"].get("name") or E[hi]["tags"].get("ref"),E[hi]["rank"],E[hi]["tags"].get("bridge"),lay(E[hi]),E[i if hi==j else j]["tags"].get("name"),E[i if hi==j else j]["rank"],lay(E[i if hi==j else j]),E[i if hi==j else j]["tags"].get("tunnel"),round(p[0]),round(p[1]),round(float(ya),1),round(float(yb),1)))
print(st); print(len(g))
import json
sys.path.insert(0,"rn"); import hy
BK=json.load(open("/home/claude/old_wt/data/bridges.json"))["b"]
def deck(p):
    r=[]
    for i,b in enumerate(BK):
        q=np.array(b["p"]).reshape(-1,3); d=np.hypot(q[:,0]-p[0],q[:,2]-p[1]); k=int(d.argmin())
        if d[k]<max(b["wl"][k],b["wr"][k])/100+1.5: r.append((i,round(float(q[k,1]),1),round((b["g"][k] or 0)/100,1)))
    return r
for k,v in sorted(g.items(),key=lambda q:-len(q[1])): 
    x=v[0]; p=np.array([[x[9],x[10]]],float); m=hy.ys(p[:,0],p[:,1])[0]; print(len(v),x,"床版",deck(p[0]),"路面",np.unique(np.round(m[~np.isnan(m)],1)).tolist())
