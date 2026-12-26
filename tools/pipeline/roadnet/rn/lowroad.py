"""国道2号の高架のすぐ下を通る側道の線が、高架の高さに引っぱられて浮いた所を、地面の高さへ戻す: python3 lowroad.py DATA   （先に low/comp.py で /tmp/comp.pkl を作る）"""
import pickle,numpy as np,sys; sys.path[:0]=["/home/claude/tl"]
import ln
T=ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]; nL=len(L)
Z=np.load('/tmp/comp.npz'); P=np.load('/tmp/rev4/new_pts.npz'); Q,I=P['Q'],P['I']; gm=Z['gm']
nm=np.array([l["nm"]>=0 and T["names"][l["nm"]]=="国道2号" for l in L]+[L[c["a"]]["nm"]>=0 and T["names"][L[c["a"]]["nm"]]=="国道2号" for c in C]); M=Q[nm[I]]

sys.path[:0]=["/tmp/rev4/t"]
from grid import hk
from collections import defaultdict
import heapq,time; T0=time.time(); print('読み込み',flush=True)
st0=np.r_[0,np.nonzero(np.diff(I))[0]+1,len(I)]; RG={int(I[a]):(a,b) for a,b in zip(st0[:-1],st0[1:])}
DISC={9721,23508,23509,23510,23511,23512,23514,38045,38047,38049,38050,23520,23521,23522,23523}      # 高架のすぐ下で、格子が床の高さを持っている側道: 近く 10m の低い所を地面とする
AR=np.array([(x,z) for x in range(-12,13,2) for z in range(-12,13,2) if x*x+z*z<=145],float)
def ground(k):
    X=Q[k][:,None,0]+AR[None,:,0]; Y=Q[k][:,None,2]+AR[None,:,1]; h=hk(X.ravel(),Y.ravel())[0].reshape(X.shape); return np.percentile(h,12,axis=1)
S0_=P['S']; F=np.zeros(len(I),bool); GR=np.zeros(len(I)); ln_=set()
for q,R in pickle.load(open('/tmp/comp.pkl','rb')):
    if Q[R[0][1],2]<3700: continue
    for i,a,b in R: F[a:b]=True; ln_.add(i)
CX=defaultdict(list)
for j,c in enumerate(C): CX[c["a"]].append(nL+j); CX[c["b"]].append(nL+j)
cn=lambda i:CX[i]
for i in DISC:
    for u in [i]+cn(i): ln_.add(u)
D2=set(DISC)|{u for i in DISC for u in cn(i)}
for i in list(ln_):
    for u in (cn(i) if i<nL else []): ln_.add(u)
ln_={i for i in ln_ if i in RG}
for i in ln_:
    a,b=RG[i]; k=np.arange(a,b); GR[k]=ground(k)
    if i in D2: F[k]|=Q[k,1]-GR[k]>.6
    elif i>=nL and (C[i-nL]["a"] in ln_ or C[i-nL]["b"] in ln_): F[k]|=(Q[k,1]-GR[k]>.6)&(b-a<90)
# 浮いている点は地面へ。ただし、本当に高い所（浮いていない点）からは 10% の坂で下りる
nb=defaultdict(list); val={}
for i in ln_:
    a,b=RG[i]
    for k in range(a,b-1): d=float(S0_[k+1]-S0_[k]); nb[k].append((k+1,d)); nb[k+1].append((k,d))
for j,c in enumerate(C):
    if nL+j not in ln_: continue
    a,b=RG[nL+j]
    for u,v in((c["a"],a),(c["b"],b-1)):
        if u in RG:
            w=RG[u][1]-1 if v==a else RG[u][0]; nb[w].append((v,0.0)); nb[v].append((w,0.0))
print('格子まで',time.time()-T0,flush=True); hp=[]
for i in ln_:
    for k in range(*RG[i]): val[k]=GR[k] if F[k] else Q[k,1]
for k in val: 
    if not F[k] : heapq.heappush(hp,(-val[k],k))
while hp:
    y,k=heapq.heappop(hp); y=-y
    if y<val[k]-1e-9: continue
    for m,d in nb[k]:
        if m in val and F[m] and y-.10*d>val[m]+1e-6: val[m]=y-.10*d; heapq.heappush(hp,(-val[m],m))
        elif m not in val: pass
TG={}
for i in ln_:
    a,b=RG[i]
    if F[a:b].any(): TG[i]=[(S0_[a:b],np.array([val[k] for k in range(a,b)]))]
print("線",len(TG),"下げた点",int(F.sum()))
_a=sys.argv; src2=open("/home/claude/tl/rn/zig.py").read().split("def zz(")[0]; sys.argv=[_a[0],_a[1]]; exec(src2)
W=[np.cumsum(A[e["o"]:e["o"]+e["m"]],0).astype(float)*scl for e in E]; Y0=[w[:,1].copy() for w in W]
for i,v in TG.items():
    w=W[i]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(w[:,[0,2]],axis=0).T))]
    for sk,yk in v:
        if len(sk)<2: continue
        k=(s>=sk[0]-.6)&(s<=sk[-1]+.6); w[k,1]=np.interp(s[k],sk,yk)
    q=w[:,1].copy(); 
    for _ in range(3): q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
    w[:,1]=q
n=len(J["lanes"])
for j,c in enumerate(J["conns"]):      # つなぎ目の高さをそろえる
    if not({n+j,c["a"],c["b"]}&set(TG)): continue
    w=W[n+j]; e0,e1=W[c["a"]][-1,1],W[c["b"]][0,1]
    if abs(w[0,1]-e0)<.011 and abs(w[-1,1]-e1)<.011: continue
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(w[:,[0,2]],axis=0).T))]; f=s/max(s[-1],.01); w[:,1]+=(e0-w[0,1])*(1-f)+(e1-w[-1,1])*f
ch=0
for i,e in enumerate(E):
    if np.abs(W[i][:,1]-Y0[i]).max()<.02: continue
    r=np.round(W[i]/scl).astype(np.int64); A[e["o"]:e["o"]+e["m"]]=np.vstack([r[:1],np.diff(r,axis=0)]); ch+=1; g=np.abs(np.diff(W[i][:,1]))/np.maximum(np.hypot(*np.diff(W[i][:,[0,2]],axis=0).T),.2); 
    if g.max()>.2: print("坂",i,round(float(g.max()),2),W[i][int(g.argmax())].round().tolist())
B=json.load(open("/home/claude/okayama-sim/data/bridges.json"))["b"]; nw=0      # 桁の下が 3.5m に足りない側道は、大型車を通さない
BS=[]
for b in B:
    if "国道2号" in b["n"]:
        p=np.array(b["p"],float).reshape(-1,3)
        for u,w_ in zip(p[:-1],p[1:]):
            m_=max(1,int(np.hypot(*(w_-u)[[0,2]])//2)); f=np.linspace(0,1,m_+1)[:,None]; q=u*(1-f)+w_*f; BS.append(np.c_[q,np.full(len(q),b["d"])])
BS=np.concatenate(BS)
for i in TG:
    if i>=n: continue
    w=W[i]; k=(np.abs(BS[:,0]-w[:,0].mean())<400)&(np.abs(BS[:,2]-w[:,2].mean())<400)
    if not k.any(): continue
    q=BS[k]; d=np.hypot(w[:,None,0]-q[None,:,0],w[:,None,2]-q[None,:,2]); c=(d<5.5)&(q[None,:,1]>w[:,None,1]+2)&(q[None,:,1]-q[None,:,3]-w[:,None,1]<3.5)
    if c.any(): J["lanes"][i]["nw"]=1; nw+=1
# 細い道 (742,-1840): 左折の線が、止まっている向かいの車のすぐ横（1.8m）を通る。向かいの車は手前で待つ
i0=min(range(n),key=lambda i:np.hypot(*(W[i][-1,[0,2]]-(740.4,-1838.6)))+np.hypot(*(W[i][-2,[0,2]]-(742.4,-1838.7)))); j0=[n+j for j,c in enumerate(J["conns"]) if c["k"]=="l" and np.hypot(*(W[n+j][0][[0,2]]-(735.9,-1848.2)))<.6]
for j in j0:
    if [i0,j] not in J["x"]: J["x"].append([i0,j]); print("手前で待つ",i0,j)
# 山の道 (-739〜-592,-2904): 線と路面が地面の下を通る。AI の車は通さない
for l in J["lanes"]:
    if {l["to"],l["fr"]}=={"9989847960","9989847940"}: l["na"]=1; print("通さない",l["c"])
v=(A.astype(np.int64)%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(F,"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(sys.argv[1]+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("高さを直した線",ch,"大型車を通さない",nw)
