"""交差点の線を 1 本ずつ、いくつかの形（今・ひとつ前・元の版・両端の向きでつないだ滑らかな線・その中間）から、路面・高さ・建物・対向の線・まっすぐさを全部くらべて選ぶ:
python3 bestshape.py DATA NPZ 元のDATA,前のDATA… [fix]   （DATA の線が元の版と違う物だけ）"""
import sys,os,json,subprocess,zlib,base64,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__))]; import ln; from lnio import save
from collections import defaultdict
D,NP_=_a[1:3]; TS=[ln.load(d) for d in _a[3].split(",")]; T=ln.load(D); L,C=T["lanes"],T["conns"]; n=len(L); W="/tmp/w/sl"; H=os.path.dirname(os.path.abspath(__file__)); R="/home/claude/okayama-sim"
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def rs(p,h): d=al(p); u=np.linspace(0,d[-1],max(3,int(np.ceil(d[-1]/h))+1)); return np.stack([np.interp(u,d,p[:,k]) for k in(0,1,2)],1)
def turn(p): x=rs(p,1.)[:,[0,2]]; a=np.unwrap(np.arctan2(*np.diff(x,axis=0).T[::-1])); return float(np.degrees(np.abs(np.diff(a)).sum()))
def rad(p):
    x=rs(p,.8)[:,[0,2]]; k=2
    if len(x)<2*k+1: return 99.
    a,b,c=x[:-2*k],x[k:-k],x[2*k:]; A,B,CC=[np.hypot(*v.T) for v in(b-a,c-b,c-a)]; s=np.abs((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])/2; return float((A*B*CC/np.maximum(4*s,1e-9)).min())
cap=lambda p,v:min(v,max(11,(2*rad(p))**.5*3.6))
def hd(p,e):
    d=al(p); q=lambda s:np.array([np.interp(s,d,p[:,0]),np.interp(s,d,p[:,2])]); v=q(min(4,d[-1]))-q(0) if e==0 else q(d[-1])-q(max(0,d[-1]-4)); return v/(np.hypot(*v)+1e-9)
def her(a,ha,b,hb,f): l=np.hypot(*(b-a)); t=np.linspace(0,1,max(4,int(l)+1))[:,None]; return a*(1-t)**3+3*(a+ha*l*f)*(1-t)**2*t+3*(b-hb*l*f)*(1-t)*t*t+b*t**3
ok=lambda c:not c.get("na") and not L[c["a"]].get("na") and not L[c["b"]].get("na")
KIND=os.environ.get("KIND","s"); cand={}
for i,c in enumerate(C):
    if not ok(c) or c["k"] not in KIND: continue
    p=c["p"]; o=TS[0]["conns"][i] if i<len(TS[0]["conns"]) else None
    if o is not None and o["a"]==c["a"] and o["b"]==c["b"] and o["p"].shape==p.shape and np.allclose(o["p"],p,atol=.03): continue
    if al(p)[-1]<1.5: continue
    a,b=p[0][[0,2]],p[-1][[0,2]]; K=[("今",p)]
    for t,nm in zip(TS,("元","前","前2","前3")):
        if i<len(t["conns"]) and t["conns"][i]["a"]==c["a"] and t["conns"][i]["b"]==c["b"]:
            q=t["conns"][i]["p"]
            if np.hypot(*(q[0]-p[0])[[0,2]])<.5 and np.hypot(*(q[-1]-p[-1])[[0,2]])<.5: q=q.copy(); q[0],q[-1]=p[0],p[-1]; K.append((nm,q))
    if c["k"]=="s":
        for f in(.25,.33,.42):
            x=her(a,hd(L[c["a"]]["p"],1),b,hd(L[c["b"]]["p"],0),f); K.append(("滑%d"%int(f*100),np.c_[x[:,0],np.zeros(len(x)),x[:,1]]))
    B=[(nm,rs(q,.5)) for nm,q in K]; base=[(nm,q) for nm,q in B if nm in("今","元","前","前2","前3")]
    for x in range(len(B)):           # 中間の形
        for y in range(x+1,len(B)):
            m=max(len(B[x][1]),len(B[y][1])); g=lambda q:np.stack([np.interp(np.linspace(0,1,m),np.linspace(0,1,len(q)),q[:,k]) for k in(0,1,2)],1); K.append((B[x][0]+"+"+B[y][0],(g(B[x][1])+g(B[y][1]))/2))
    cand[i]=[(nm,rs(q,.7)) for nm,q in K]
print("調べる線",len(cand),"形",sum(map(len,cand.values())))
# 路面（書き出し + roadfix の帯）
z=np.load(NP_); V=[z["v"][z["m"]<=3].astype(np.float32)]; F=json.load(open(D+"/roadfix.json")); hw=F.get("hw") or 1.6; S=[]
for f,A in F["files"].items():
    if not f.startswith("road@"): continue
    for a in A:
        q=np.array(a,float).reshape(-1,3); 
        if len(q)<2: continue
        t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; l=np.c_[q[:,0]-t[:,1]*hw,q[:,1],q[:,2]+t[:,0]*hw]; r=np.c_[q[:,0]+t[:,1]*hw,q[:,1],q[:,2]-t[:,0]*hw]; S+=[np.stack([l[:-1],r[:-1],r[1:]],1),np.stack([l[:-1],r[1:],l[1:]],1)]
V=np.concatenate(V+[np.concatenate(S).astype(np.float32)]); V.tofile(W+"/t.f32"); z["v"][(z["m"]==1)|(z["m"]==2)].astype(np.float32).tofile(W+"/w.f32"); del z
# 高さは今の線の割合で。左右 0.9m と中心
O=[]; IDX=[]
for i,K in cand.items():
    p=C[i]["p"]; dp=al(p); 
    for k,(nm,q) in enumerate(K):
        d=al(q); q[:,1]=np.interp(d/max(d[-1],1e-6),dp/dp[-1],p[:,1]); r=rs(q,.5); t=np.gradient(r[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9
        for w in(0,-.9,.9): O.append(np.c_[np.full(len(r),0),np.full(len(r),0),r[:,0]+t[:,1]*w,r[:,1],r[:,2]-t[:,0]*w]); IDX.append((i,k,w))
ln_=[len(o) for o in O]; np.vstack(O).tofile(W+"/p.f64"); subprocess.run(["gcc","-O2","-o",W+"/slit",H+"/slit.c","-lm"],check=True); subprocess.run([W+"/slit",W+"/t.f32",W+"/p.f64",W+"/o.u8"],check=True); u=np.split(np.fromfile(W+"/o.u8",np.uint8)>0,np.cumsum(ln_)[:-1])
off=defaultdict(lambda:[0.,0.])
subprocess.run([W+"/slit",W+"/w.f32",W+"/p.f64",W+"/o2.u8"],check=True); u2=np.split(np.fromfile(W+"/o2.u8",np.uint8)==0,np.cumsum(ln_)[:-1]); wk=defaultdict(float)   # 歩道・島の面の上
for (i,k,w),m in zip(IDX,u2): wk[(i,k)]+=m.sum()*.5*(3 if w==0 else .7)
for (i,k,w),m in zip(IDX,u): off[(i,k)][0 if w==0 else 1]+=m.sum()*.5
G=json.load(open(R+"/data/scene.json"))["drive"]; b=zlib.decompress(base64.b64decode(open(R+"/data/geo_drive.txt").read())); nn=G["nx"]*G["nz"]
BB=np.unpackbits(np.frombuffer(b[3*nn:3*nn+G["brow"]*G["bnz"]],np.uint8).reshape(G["bnz"],G["brow"]),axis=1).astype(bool); inb=lambda x,z_:BB[np.clip(np.floor(z_-G["z0"]).astype(int),0,BB.shape[0]-1),np.clip(np.floor(x-G["x0"]).astype(int),0,BB.shape[1]-1)]
# 近くの、別の口から来る線（向かい合い・合流）との間
cell=defaultdict(list); SM={}
def reg(i,p): 
    q=rs(p,1.); SM[i]=q
    for k in {(int(x//12),int(zz//12)) for x,_,zz in q}: cell[k].append(i)
for i,l in enumerate(L):
    if not l.get("na"): reg(i,l["p"])
for i,c in enumerate(C):
    if ok(c): reg(n+i,c["p"])
def close(i,q):
    c=C[i]; r=rs(q,1.); N={j for x,_,zz in r for dx in(-3,3) for dz in(-3,3) for j in cell.get((int((x+dx)//12),int((zz+dz)//12)),())}; t=np.gradient(r[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; bad=np.zeros(len(r))
    for j in N:
        if j==n+i or j in(c["a"],c["b"]): continue
        if j>=n and (C[j-n]["a"]==c["a"] or C[j-n]["b"]==c["b"]): continue
        s=SM[j]; D_=np.hypot(r[:,None,0]-s[None,:,0],r[:,None,2]-s[None,:,2]); m=D_.argmin(1); d=D_[np.arange(len(r)),m]; h=np.gradient(s[:,[0,2]],axis=0); h/=np.hypot(*h.T)[:,None]+1e-9; co=(t*h[m]).sum(1); k=(d<1.8)&(np.abs(co)>.9)&(np.abs(r[:,1]-s[m,1])<2); bad=np.maximum(bad,np.where(k,(1.8-d)/1.8,0))
    return float(bad.sum())
os.environ.setdefault("MASK","/home/claude/tl/mask2.u8"); import audit
def isl(q):
    r=rs(q,.5); t=np.gradient(r[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; m=np.zeros(len(r),bool)
    for w in(-.8,.8): m|=(audit.bits(r[:,0]+t[:,1]*w,r[:,2]-t[:,0]*w)&5)>0
    return float(m.sum())*.5
new={}; rep=[]
for i,K in cand.items():
    c=C[i]; v0=c["v"]; best=None; now=None
    for k,(nm,q) in enumerate(K):
        o=off[(i,k)]; h=rs(q,.5); hit=float(inb(h[:,0],h[:,2]).sum())*.5; cl=close(i,q); t,v=turn(q),cap(q,v0)
        g_=isl(q); s=3*o[0]+1*o[1]+4*hit+2.5*g_+wk[(i,k)]+1.6*cl+t/12*(1.6 if L[c["a"]]["c"] in "tps" and L[c["b"]]["c"] in "tps" else 1)*(c["k"]=="s")+(v0-v)/4*(c["k"]=="s")+20*max(0,3-rad(q))+(4*max(0,4.5-rad(q)) if c["k"] in "lr" else 0)+(0 if k==0 else .3); rec=(s,k,nm,o[0],o[1],hit,cl,t,v)
        if k==0: now=rec
        if best is None or s<best[0]: best=rec
    if os.environ.get('ONLY') and str(i) not in os.environ['ONLY'].split(','): continue
    if best[1]!=0 and best[0]<now[0]-.5: new[("conns",i)]=K[best[1]][1]; rep.append((now[0]-best[0],i,now,best))
f=lambda r:"点%.0f 外%.1f/%.1f 建%.1f 近%.1f 曲%.0f 速%.0f"%(r[0],r[3],r[4],r[5],r[6],r[7],r[8])
print("替えた",len(new)); [print(i,C[i]["p"][len(C[i]["p"])//2][[0,2]].round().tolist(),b_[2],f(a),"→",f(b_)) for _,i,a,b_ in sorted(rep,key=lambda r:-r[0])[:int(os.environ.get("SHOW",25))]]
if len(_a)>4: save(D,json.load(open(D+"/traffic.json")),new)
