"""地下道・建物のきわで、車体が壁や建物に入る大通りの車線を、道ごと内側へ寄せる: python3 wall.py DATA [fix]"""
import sys,os; _a=sys.argv; fix=len(_a)>2
import json,base64,zlib,numpy as np
from collections import defaultdict
sys.path[:0]=["/home/claude/tl"]; import ln
D=os.path.abspath(_a[1]); R=os.environ.get("REPO","/home/claude/okayama-sim")
G=json.load(open(R+"/data/scene.json"))["drive"]; b=zlib.decompress(base64.b64decode(open(R+"/data/geo_drive.txt").read())); n=G["nx"]*G["nz"]
BB=np.unpackbits(np.frombuffer(b[3*n:3*n+G["brow"]*G["bnz"]],np.uint8).reshape(G["bnz"],G["brow"]),axis=1).astype(bool); X0,Z0=G["x0"],G["z0"]
def inb(x,z): return BB[np.clip((z-Z0).astype(int),0,BB.shape[0]-1),np.clip((x-X0).astype(int),0,BB.shape[1]-1)]
T=ln.load(D); L,C=T["lanes"],T["conns"]; nl=len(L); P=[e["p"].copy() for e in L+C]; ch=set()
def rs(p,st=1.0):
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; m=max(2,int(np.ceil(l[-1]/st))+1); s=np.linspace(0,l[-1],m); return np.stack([np.interp(s,l,p[:,k]) for k in range(3)],1),s
def nrm(p): t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; return np.c_[-t[:,1],t[:,0]]     # 右の向き（x 東・z 南で、進む向きの右）
def clear(p,N,side):
    """side(+1 右,-1 左) の建物までの距離（3m まで）"""
    r=np.full(len(p),3.); 
    for d in np.arange(3,-.01,-.1): r[inb(p[:,0]+side*N[:,0]*d,p[:,2]+side*N[:,1]*d)]=d
    return r
out=defaultdict(list); inn=defaultdict(list)
for j,c in enumerate(C): out[c["a"]].append(j); inn[c["b"]].append(j)
grp=defaultdict(list)
for i,l in enumerate(L):
    if l["c"] in "tps": grp[(l["fr"],l["to"],l["n"])].append(i)
W=1.45; need={}
for K,v in grp.items():
    if K[2]<2: continue      # 片側1車線は、寄せると向かいの車と近くなり、ふらつきが増えるだけなので触らない
    v.sort(key=lambda i:L[i]["k"]); q,s=rs(P[v[0]]); 
    if len(q)<4: continue
    lo=np.zeros(len(q)); hi=np.zeros(len(q)); bad=0
    for i in v:
        p,_=rs(P[i],s[-1]/(len(q)-1) if len(q)>1 else 1); 
        if len(p)!=len(q): l_=np.linspace(0,1,len(q)); u=np.linspace(0,1,len(p)); p=np.stack([np.interp(l_,u,p[:,k]) for k in range(3)],1)
        N=nrm(p); r=clear(p,N,1); l=clear(p,N,-1); bad+=((r<1.25)|(l<1.25)).sum(); hi=np.maximum(hi,W-l); lo=np.maximum(lo,W-r)    # hi: 右へ, lo: 左へ
    if bad<4: continue
    d=np.where((hi>0)&(lo>0),(hi-lo)/2,np.where(hi>0,hi,-lo)); need[K]=(v,d,bad)
print("壁に近い組",len(need),"点",sum(x[2] for x in need.values()))
# 道の先と手前へなだらかに広げる（25m で 1.5m）
def smooth(d):
    m=60; k=50; e=np.pad(d,m); a=np.arange(-k,k+1); w=np.cos(a/k*np.pi/2)**2; X=np.pad(e,k); V=np.lib.stride_tricks.sliding_window_view(X,2*k+1)*w; e2=np.take_along_axis(V,np.abs(V).argmax(1)[:,None],1)[:,0]; h=np.hanning(25); h/=h.sum()
    return np.convolve(np.pad(e2,12,mode="edge"),h,"valid")[m:-m]
off={}     # lane -> (s, d)
for K,(v,d,bad) in need.items():
    g=np.clip(smooth(d),-1.6,1.6)
    for i in v: off[i]=g
def ends(i,k): return off[i][k] if i in off else 0
# 先・手前の車線へ引き継ぐ
q=[i for i in list(off)]
for i in q:
    for J,k,kk in((out[i],-1,"b"),(inn[i],0,"a")):
        e=off[i][k]
        if abs(e)<.05: continue
        for j in J:
            if C[j]["k"]!="s": continue
            t=C[j][kk]
            if t in off or L[t]["c"] not in "tps": continue
            p,s=rs(P[t]); u=np.arange(len(p)) if kk=="b" else np.arange(len(p))[::-1]; off[t]=e*np.where(u<50,np.cos(np.minimum(u,50)/50*np.pi/2)**2,0)
mvd={}
for i,g in off.items():
    p,s=rs(P[i]); g=np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(g)),g); N=nrm(p); q=p.copy(); q[:,[0,2]]+=N*g[:,None]; mvd[i]=(p,q); 
def body(p):
    N=nrm(p); m=np.zeros(len(p),bool)
    for w in(-1.1,-.6,0,.6,1.1): m|=inb(p[:,0]+N[:,0]*w,p[:,2]+N[:,1]*w)
    return int(m.sum())
# 向かいの車線との間（3m）を割るなら縮める
allp={i:(mvd[i][1] if i in mvd else rs(P[i])[0]) for i in range(nl) if L[i]["c"] in "tps"}
pts=np.concatenate([allp[i] for i in allp]); pid=np.concatenate([np.full(len(allp[i]),i) for i in allp])
def near(i,p):
    k=(np.abs(pts[:,0]-p[:,0].mean())<np.ptp(p[:,0])/2+6)&(np.abs(pts[:,2]-p[:,2].mean())<np.ptp(p[:,2])/2+6)&(pid!=i); o=pts[k]; 
    if not len(o): return 9
    return float(np.sqrt(((p[3:-3,None,[0,2]]-o[None][:,:,[0,2]])**2).sum(-1)+9*(np.abs(p[3:-3,None,1]-o[None,:,1])>2.5)).min()) if len(p)>8 else 9
for it in range(6):
    n_=0
    for i in list(mvd):
        p,q=mvd[i]; a,b_=near(i,p),near(i,q)
        if b_<min(a,2.7)-.05: mvd[i]=(p,p+(q-p)*(.7 if it<5 else 0)); n_+=1
    for i in mvd: pts[pid==i]=mvd[i][1]
    if not n_: break
b0=sum(body(m[0]) for m in mvd.values()); b1=sum(body(m[1]) for m in mvd.values()); print("動かす車線",len(mvd),"壁に入る点",b0,"→",b1)
for i,(p,q) in sorted(mvd.items(),key=lambda x:-body(x[1][0]))[:24]: print(i,L[i]["c"],f"{L[i]['k']}/{L[i]['n']}",body(p),"→",body(q),"となりとの間",round(near(i,p),1),"→",round(near(i,q),1),p[len(p)//2].round().tolist())
if fix:
    F=D+"/traffic.json"; J=json.load(open(F)); raw=zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())); bt=np.frombuffer(raw,np.uint8); M=J["pts"]["n"]; A=np.zeros((M,3),np.int64)
    for c in range(3):
        o=c*4*M; A[:,c]=(bt[o:o+M].astype(np.uint32)|(bt[o+M:o+2*M].astype(np.uint32)<<8)|(bt[o+2*M:o+3*M].astype(np.uint32)<<16)|(bt[o+3*M:o+4*M].astype(np.uint32)<<24)).view(np.int32)
    EE=J["lanes"]+J["conns"]; add=[]; pos=M; k_=0
    def put(i,q):
        global pos
        r=np.round(q*100).astype(np.int64); EE[i]["o"]=pos; EE[i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r)
    for i,(p,q) in mvd.items(): put(i,q); k_+=1
    for j,c in enumerate(C):
        if c["a"] not in mvd and c["b"] not in mvd: continue
        d0=(mvd[c["a"]][1]-mvd[c["a"]][0])[-1] if c["a"] in mvd else np.zeros(3); d1=(mvd[c["b"]][1]-mvd[c["b"]][0])[0] if c["b"] in mvd else np.zeros(3)
        if max(np.abs(d0).max(),np.abs(d1).max())<.01: continue
        q,s=rs(P[nl+j]); f=(s/s[-1])[:,None]; f=f*f*(3-2*f); put(nl+j,q+d0*(1-f)+d1*f); k_+=1
    A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); o_=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(o_.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":")); print("書いた",k_)
