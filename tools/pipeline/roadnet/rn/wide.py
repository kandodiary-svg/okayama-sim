"""交差点のきつい曲がり（真ん中の半径が小さい線）を、車線の端を少し切りつめて、路面の中で大きく回らせる: python3 wide.py DATA OUT [fix]
同じ車線から出るほかの線は、切った分を頭に足すので形は変わらない。"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64,os
from collections import defaultdict,Counter
D,O=_a[1:3]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]
NX,NZ=45440,36512; MASK=np.memmap(os.environ.get("MASK","/home/claude/tl/mask2.u8"),np.uint8,"r")
def good(x,z): i=np.floor((x+4048)/.25).astype(int); j=np.floor((z+4692)/.25).astype(int); q=MASK[np.clip(j,0,NZ-1)*NX+np.clip(i,0,NX-1)]; return ((q&2)>0)&((q&5)==0)
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def at(p,d,s): return np.array([np.interp(s,d,p[:,k]) for k in range(3)])
def cut(p,a,b):
    d=al(p); k=(d>a+.05)&(d<b-.05); return np.vstack([at(p,d,a),p[k],at(p,d,b)])
def head(p,d,s,w=.7): a,b=at(p,d,max(0,s-w)),at(p,d,min(d[-1],s+w)); v=(b-a)[[0,2]]; return v/(np.hypot(*v)+1e-9)
def crv(p,st=1.0):
    d=al(p); T_=d[-1]
    if T_<2: return 9e9
    m=0
    for a,b in((0,T_),(.35,T_),(0,T_-.35)):   # 点検（audit.py）と同じ数え方。始めの位置を少し変えても足りるように
        n=max(2,int((b-a)/st)+1); q=np.linspace(a,b,n); x=np.stack([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,2])],1); g=np.gradient(x,axis=0); h=np.arctan2(g[:,1],g[:,0]); c=np.zeros(n); c[:-1]=np.abs((np.diff(h)+np.pi)%(2*np.pi)-np.pi); w=c.copy(); w[1:-1]=(c[:-2]+c[1:-1]+c[2:])/3; m=max(m,w.max())
    return 1/max(m,1e-4)
def offs(p,w=1.0):
    """路面から出る長さ（左右 w m と、車の前後の角）"""
    d=al(p); q=np.arange(0,d[-1],.5); x=np.stack([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,2])],1); u=np.gradient(x,axis=0) if len(x)>1 else np.ones((1,2)); u/=np.hypot(*u.T)[:,None]+1e-9; b=np.zeros(len(x),bool)
    for f,s in((0,w),(0,-w),(2.1,.8),(2.1,-.8),(-1.6,.8),(-1.6,-.8)): b|=~good(x[:,0]+u[:,0]*f+u[:,1]*s,x[:,1]+u[:,1]*f-u[:,0]*s)
    return b.sum()*.5
# 向かい合う車線・となりの車線
cell=defaultdict(list); PX=[]
for i,l in enumerate(L):
    if l.get("na"): continue
    d=al(l["p"]); q=np.arange(0,d[-1]+.5,1.5); x=np.stack([np.interp(q,d,l["p"][:,0]),np.interp(q,d,l["p"][:,2])],1); u=np.gradient(x,axis=0) if len(x)>1 else np.ones((1,2)); u/=np.hypot(*u.T)[:,None]+1e-9
    for a,b in zip(x,u): cell[(int(a[0]//6),int(a[1]//6))].append((i,a[0],a[1],b[0],b[1]))
def clash(p,ex,y=None):
    """ほかの車線（同じ高さは見ない）へ 2.0m より近づく点の数"""
    d=al(p); q=np.arange(.5,d[-1],1.); x=np.stack([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,2])],1); n=0
    for a in x:
        c,e=int(a[0]//6),int(a[1]//6); R=[r for u in(-1,0,1) for v in(-1,0,1) for r in cell.get((c+u,e+v),()) if r[0] not in ex]
        if R and min((r[1]-a[0])**2+(r[2]-a[1])**2 for r in R)<4: n+=1
    return n
def fillet(P,h,Q,g,yp,yq,Rmax=9.):
    cr=h[0]*g[1]-h[1]*g[0]; co=float(h@g); th=np.arctan2(abs(cr),co)
    if abs(cr)<.12: return None
    v=Q-P; u=(v[0]*g[1]-v[1]*g[0])/cr; X=P+h*u; w=float((Q-X)@g)
    if u<.3 or w<.3: return None
    t=np.tan(th/2); R=min(u,w)/t; R=min(R,Rmax); e=R*t; a=X-h*e; b=X+g*e; s=np.sign(cr); c=a+s*R*np.array([-h[1],h[0]]); n=max(4,int(R*th/.7)+1); f=np.linspace(0,th,n)*s; r=a-c
    arc=np.stack([c[0]+r[0]*np.cos(f)-r[1]*np.sin(f),c[1]+r[0]*np.sin(f)+r[1]*np.cos(f)],1); q=np.vstack([P,arc,Q]); k=np.r_[True,np.hypot(*np.diff(q,axis=0).T)>.05]; q=q[k]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; y=np.interp(d/d[-1],[0,1],[yp,yq])
    return R,np.stack([q[:,0],y,q[:,1]],1)
big=lambda c:L[c["a"]]["c"] in "tps" or L[c["b"]]["c"] in "tps"
NA=lambda c:c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na")
todo=[]; 
for i,c in enumerate(C):
    if NA(c): continue
    r=crv(c["p"]); lim=4.5 if big(c) else 3.0
    if r<lim+.02: todo.append((i,r))
if os.environ.get("KINK"): todo=[(i,0) for i in json.load(open(os.environ["KINK"])) if not NA(C[i])]
print("きつい線",len(todo),"大通り",sum(big(C[i]) for i,_ in todo)); res={}; fail=[]
LD=[al(l["p"]) for l in L]
def amax(a): l=L[a]; return max(0,min(8.,(LD[a][-1]-l["sig"]["s"]-.3) if l.get("sig") else 8.,LD[a][-1]*.45))
def bmax(b): l=L[b]; return max(0,min(8.,(l["sig"]["s"]-6) if l.get("sig") else 8.,LD[b][-1]*.45))
for i,r0 in todo:
    c=C[i]; a,b=c["a"],c["b"]; pa,pb=L[a]["p"],L[b]["p"]; da,db=LD[a],LD[b]; W=np.vstack([pa,c["p"][1:],pb[1:]]) ; Dw=al(W); s0,s1=da[-1],da[-1]+al(c["p"])[-1]
    o0=offs(cut(W,max(0,s0-5),min(Dw[-1],s1+5))); k0=clash(cut(W,max(0,s0-5),min(Dw[-1],s1+5)),(a,b)); best=None; want=5.2 if big(c) else 4.2
    for ta in np.arange(0,amax(a)+.01,.5):
        for tb in np.arange(0,bmax(b)+.01,.5):
            if best and best[0]>=want and best[1]<=ta+tb: continue
            A,B=at(W,Dw,s0-ta),at(W,Dw,s1+tb); f=fillet(A[[0,2]],head(W,Dw,s0-ta) if ta>.7 else head(pa,da,da[-1]),B[[0,2]],head(W,Dw,s1+tb) if tb>.7 else head(pb,db,0),A[1],B[1])
            if f is None or f[0]<max(r0+.3,3.2) or f[0]<(best[0]+.1 if best and best[0]<want else 0): continue
            q=np.vstack([cut(W,max(0,s0-5),s0-ta)[:-1],f[1],cut(W,s1+tb,min(Dw[-1],s1+5))[1:]]) if ta<5 and tb<5 else f[1]
            if offs(q)>o0+.01 or clash(q,(a,b))>k0: continue
            rr=min(want,f[0])
            if best is None or rr>best[0]+.05 or rr>=best[0]-.01 and ta+tb<best[1]: best=(rr,ta+tb,ta,tb,f[1],crv(f[1]))
    if best: res[i]=best
    else: fail.append((i,r0))
lim=lambda c:4.5 if big(c) else 3.0
ok=[i for i in res if res[i][5]>=lim(C[i])]; print("直せる",len(ok),"良くなるが足りない",len(res)-len(ok),"直せない",len(fail)); print("切る長さ",np.percentile([res[i][1] for i in res],[25,50,75,90,100]))
import pickle; pickle.dump((res,fail),open(O,"wb"))
