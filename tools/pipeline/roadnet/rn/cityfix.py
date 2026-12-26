"""新しい建物（v374 岡山市役所 新庁舎）をよける: (0,1200) の西向き 2 車線のうち、右を北へ寄せ、庁舎の中を通る左は車を通さない。路面の帯と岡電 大学病院線（戻り）の通り道も同じだけ動かす
本線のただ一つの入り口なのに閉じていた短い道（城下の西向き 24568/24569、(-3500,1790) の 21998/18277）を開ける: python3 cityfix.py DATA REPO"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64
D,R=_a[1:3]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]; W=12960; X=12961
sh=lambda x,z: np.interp(x,[-25.7,-12,0,14,28],[1196.7,1198.0,1198.9,1199.5,1199.7])   # 新しい中心線
new={}
p=L[W]["p"].copy(); p[:,2]=sh(p[:,0],0); new[("lanes",W)]=p
for j,c in enumerate(C):
    if c["b"]==W:   # 右折: 入口の向き（南）から西へ、なめらかに
        a=c["p"][0]; b=p[0]; t0=c["p"][2]-c["p"][0]; t0=t0/np.linalg.norm(t0[[0,2]]); t1=p[1]-p[0]; t1=t1/np.linalg.norm(t1[[0,2]]); s=np.linspace(0,1,19)[:,None]
        ix=a[2]; k=.5523*1.0; h0=(b[2]-a[2])*.62; h1=(a[0]-b[0])*.62; new[("conns",j)]=(1-s)**3*a+3*(1-s)**2*s*(a+t0*h0)+3*(1-s)*s*s*(b-t1*h1)+s**3*b; new[("conns",j)][:,1]=np.linspace(a[1],b[1],19)
    if X in(c["a"],c["b"]): J["conns"][j]["na"]=1
J["lanes"][X]["na"]=1
op={24568,24569,21998,18277}
for i in op: J["lanes"][i].pop("na",None)
for j,c in enumerate(C):
    if c["a"] in op or c["b"] in op:
        if c["a"]==31697: continue   # 南からの左折は左の車線（24572）だけ
        if J["conns"][j].get("na"): print("開ける",j,c["a"],c["b"],c["k"])
        J["conns"][j].pop("na",None)
M=J["pts"]["n"]; bt=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
for c in range(3):
    o=c*4*M; A[:,c]=sum(bt[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
add=[]; pos=M
for (g,i),q in new.items(): r=np.round(q*100).astype(np.int64); J[g][i]["o"]=pos; J[g][i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r)
A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":"))
# 路面の帯
f=R+"/data/roadfix.json"; Q=json.load(open(f)); n=0
for k in("road@-1_1","road@0_1"):
    o=[]
    for s in Q["files"][k]:
        P=np.array(s).reshape(-1,3)
        if ((P[:,0]>-26)&(P[:,0]<41)&(P[:,2]>1205.5)&(P[:,2]<1220)).sum()>=max(1,len(P)//3): n+=1; continue
        if len(P)>3 and abs(P[0,0]-28.1)<.2 and abs(P[0,2]-1202.8)<.2: n+=1; continue
        if abs(P[0,0]-35.5)<.2 and abs(P[0,2]-1202.4)<.2: n+=1; continue
        o.append(s)
    Q["files"][k]=o
g=lambda q:[round(float(x),2) for r_ in q for x in (r_[0],r_[1]-.01,r_[2])]
cp=[q for (g_,i),q in new.items() if g_=="conns"][0]
Q["files"]["road@0_1"]+=[g(np.vstack([cp[cp[:,0]<39][:-1],p]))]; json.dump(Q,open(f,"w"),ensure_ascii=False,separators=(",",":")); print("帯を消す",n)
# 大学病院線
f=R+"/data/bus_routes.json"; B=json.load(open(f)); r=[r for r in B["routes"] if r["key"]=="okaden_daigaku_r"][0]; P=np.array(r["path"]); al=lambda P:np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,[0,2]],axis=0).T))]
a=al(P); hit=[k for k in range(len(P)) if abs(P[k,0]-40)<1.5 and abs(P[k,2]-1212.5)<.8]; a_=hit[0]; i=[k for k in range(a_,len(P)) if abs(P[k,0]+25.7)<1.2 and abs(P[k,2]-1196.7)<2]; b_=i[0]+1
S=P[a_]; t0=P[a_]-P[a_-2]; t0/=np.linalg.norm(t0[[0,2]]); E_=np.array([26.,p[1][1],sh(26,0)]); s=np.linspace(0,1,25)[:,None]; full=np.vstack([(1-s)**3*S+3*(1-s)**2*s*(S+t0*7.4)+3*(1-s)*s*s*(E_+np.array([8.,0,0]))+s**3*E_,p[p[:,0]<25]]); full[:25,1]=np.linspace(S[1],E_[1],25)
d=np.r_[0,np.cumsum(np.hypot(*np.diff(full[:,[0,2]],axis=0).T))]; u=np.arange(0,d[-1]-.3,1.0); full=np.stack([np.interp(u,d,full[:,c]) for c in range(3)],1)
if "bus" in _a[3:]:
    N=np.vstack([P[:a_],full,P[b_:]]); dl=al(N)[-1]-a[-1]; aa=a[b_]; r["path"]=[[round(float(x),2) for x in w] for w in N]
    for s in r["stops"]:
        if s["arc"]>aa: s["arc"]=round(s["arc"]+dl,1)
    for s in r["signals"]:
        if s["s"]>aa: s["s"]=round(s["s"]+dl,1)
    json.dump(B,open(f,"w"),ensure_ascii=False,separators=(",",":")); print("バス 長さの差",round(dl,2))
