"""確認役（11 回目）が見つけた所: 向かいの線 29456 を元の位置へ、建物の壁に寄る 20885・22932 を道の中へ 0.9m、建物を通る交差点の線は車を通さず、足した帯も消す: python3 last2.py DATA 前のDATA REPO"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64
from collections import defaultdict
D,O,R=_a[1:4]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]; OL=ln.load(O)["lanes"]
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; sm=lambda t:t*t*(3-2*t)
def rs(p,st=2.): d=al(p); k=max(2,int(d[-1]/st)+1); u=np.linspace(0,d[-1],k); return np.stack([np.interp(u,d,p[:,c]) for c in range(3)],1)
new={}
def put(i,p):
    new[("lanes",i)]=p
    for j,c in enumerate(C):
        for e,m,s in((c["a"],-1,0),(c["b"],0,-1)):
            if e!=i: continue
            dd=p[m]-L[i]["p"][m]
            if np.hypot(dd[0],dd[2])<.02: continue
            g=new.get(("conns",j),c["p"].copy()); d=al(g); f=(1-d/d[-1]) if s==0 else d/d[-1]; new[("conns",j)]=g+dd[None]*sm(f)[:,None]
q=np.concatenate([OL[r]["p"] for r in(5118,5116)]); q=q[np.argsort(q[:,0])]; p=rs(L[29456]["p"]); p[:,2]=np.interp(p[:,0],q[:,0],q[:,2]); put(29456,p)
for i,m in((20885,.9),(22932,.8)):   # 進む向きの右へ
    p=rs(L[i]["p"]); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]; d=al(p); w=sm(np.clip(np.minimum(d,d[-1]-d)/4,0,1)) if d[-1]>12 else np.ones(len(p)); p[:,0]+=-t[:,1]*m*w; p[:,2]+=t[:,0]*m*w; put(i,p)
no=[82702,82704,53014,53016,10121,66225]
for j in no: J["conns"][j]["na"]=1
E=lambda j:J["conns"][j].get("na") or J["lanes"][C[j]["a"]].get("na") or J["lanes"][C[j]["b"]].get("na")
out=defaultdict(list); [out[c["a"]].append(j) for j,c in enumerate(C)]; cut=[]
st=[C[j]["a"] for j in no]; inn=defaultdict(list); [inn[c["b"]].append(c["a"]) for c in C]
while st:   # 出口が無くなった細い道も
    a=st.pop()
    if J["lanes"][a].get("na") or not out[a] or not all(E(j) for j in out[a]): continue
    if L[a]["c"] in "tps": print("本線の出口が無くなる",a); continue
    J["lanes"][a]["na"]=1; cut.append(a); st+=inn[a]
print("出口が無くなって閉じた道",cut)
M=J["pts"]["n"]; bt=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
for c in range(3):
    o=c*4*M; A[:,c]=sum(bt[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
add=[]; pos=M
for (g,i),p in new.items(): r=np.round(p*100).astype(np.int64); J[g][i]["o"]=pos; J[g][i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r)
A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); outb=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(outb.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":")); print("動かした",[k[1] for k in new])
f=R+"/data/roadfix.json"; Q=json.load(open(f)); prev=json.load(open(_a[4])) if len(_a)>4 else None; k=0
P=np.concatenate([rs(C[j]["p"],.5) for j in no])[:,[0,2]]
for t,vv in Q["files"].items():
    old={json.dumps(s) for s in prev["files"].get(t,[])} if prev else set(); o=[]
    for s in vv:
        w=np.array(s,float).reshape(-1,3)[:,[0,2]]
        if json.dumps(s) not in old and (np.hypot(w[:,None,0]-P[None,:,0],w[:,None,1]-P[None,:,1]).min(1).max()<.6 or np.hypot(*(w.mean(0)-[592,1430]))<14): k+=1; print("帯を消す",w[[0,-1]].tolist()); continue
        o.append(s)
    Q["files"][t]=o
json.dump(Q,open(f,"w"),ensure_ascii=False,separators=(",",":"))
