"""v413 の仕上げ: 高さを直して急な段ができた線を元の高さへ戻し、白線を隠す・車線より高い板（kq）を外し、同じ向きの車線の間に引いた実線を破線にする
python3 stepback.py OLD(公開中) DATA SHOWN.npz [fix]"""
import sys,json,numpy as np; _a=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,tl,surf,marksio
from collections import defaultdict
O,D=_a[1:3]; A=tl.load(O); T=ln.load(D); arc=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def oy(t,i,q):
    p=A[t][i]["p"]; s=arc(p); u=arc(q); return np.interp(u*(s[-1]/max(u[-1],1e-6)),s,p[:,1])
def step(q):
    u=arc(q); g=np.arange(0,max(u[-1]-1,0)+1e-6,.25); y=q[:,1]; return np.abs(np.interp(g+1,u,y)-np.interp(g,u,y)).max(initial=0)
NL={}; back=set(); ch=set()
for t in("lanes","conns"):
    for i,l in enumerate(T[t]):
        if np.abs(l["p"][:,1]-oy(t,i,l["p"])).max()>.03: ch.add((t,i))
def rev(k):
    if k in back or k not in ch: return False
    q=T[k[0]][k[1]]["p"].copy(); q[:,1]=oy(*k,q); NL[k]=q; back.add(k); return True
for k in ch:
    q=T[k[0]][k[1]]["p"]; o=q.copy(); o[:,1]=oy(*k,q); a,b=step(q),step(o)
    if a>.18 and a>b+.05: rev(k)
n0=len(back); P=lambda t,i:NL.get((t,i),T[t][i]["p"])
for _ in range(40):
    n=0
    for i,c in enumerate(T["conns"]):
        q=P("conns",i)
        for l,e,f in((c["a"],0,-1),(c["b"],-1,0)):
            if abs(P("lanes",l)[f,1]-q[e,1])>.05: n+=rev(("lanes",l)) or rev(("conns",i))
    if not n: break
print("高さを変えた線",len(ch),"段で戻した",n0,"つながりで戻した",len(back)-n0)
bad=0; m1=0
for t in("lanes","conns"):
    for i,l in enumerate(T[t]):
        if (t,i) in ch: q=P(t,i); o=q.copy(); o[:,1]=oy(t,i,q); bad+=step(q)>.25 and step(o)<=.25
for i,c in enumerate(T["conns"]): q=P("conns",i); m1=max(m1,abs(P("lanes",c["a"])[-1,1]-q[0,1]),abs(P("lanes",c["b"])[0,1]-q[-1,1]))
print("新しい 25cm 超の段",bad,"つなぎ目の段 最大",round(m1,3))
V,M,K=surf.load(_a[3]); F=json.load(open(D+"/roadfix.json")); F0=json.load(open(O+"/roadfix.json"))["kq"]; C=[];ID=[]
for f,a in F["kq"].items():
    fx,fz=map(int,f[5:].split("_")); a=np.array(a).reshape(-1,12)
    for j in range(len(F0.get(f,[]))//12,len(a)): q=a[j].reshape(4,3).astype(float); q[1:]+=q[0]; C.append(np.c_[q[:,0]/100+fx*800+400,q[:,1]/1000,q[:,2]/100+fz*800+400]); ID.append((f,j))
C=np.array(C); mid=C.mean(1); PT=np.concatenate([C*.85+mid[:,None]*.15,mid[:,None],(C+np.roll(C,1,1))/2],1); mk=(M==4); h=surf.near(V,mk,PT.reshape(-1,3)).reshape(len(C),-1); road=surf.near(V,(M==0)&(K==0),PT.reshape(-1,3)).reshape(len(C),-1)
hide=((h<-.02)&(h>-1.)&(np.abs(h-road)<.12)).any(1)
G=defaultdict(list)
for t in("lanes","conns"):
    for i,l in enumerate(T[t]):
        if l.get("na"): continue
        p=P(t,i); s=arc(p)
        for u in np.arange(0,s[-1]+.01,1.): x,y,z=[np.interp(u,s,p[:,k]) for k in range(3)]; G[int(x//3),int(z//3)].append((x,y,z))
hi=np.zeros(len(C),bool)
for n,c in enumerate(mid):
    L=[(abs(p[1]-c[1]),p[1]) for a in(-1,0,1) for b in(-1,0,1) for p in G.get((int(c[0]//3)+a,int(c[2]//3)+b),()) if (p[0]-c[0])**2+(p[2]-c[2])**2<4]
    if L: y=min(L)[1]; hi[n]=.12<c[1]-y<1.6
e1=C[:,1]-C[:,0]; e2=C[:,2]-C[:,0]; nn=np.cross(e1,e2); tilt=np.abs(nn[:,1])/np.maximum(np.linalg.norm(nn,axis=1),1e-9); st=(tilt<.82)&(np.ptp(C[:,:,1],1)>.12)
dr=hide|hi|st; print("足した板",len(C),"白線を隠す",hide.sum(),"車線より高い",hi.sum(),"急に傾く",st.sum(),"外す",dr.sum())
rm=defaultdict(set)
for (f,j),d in zip(ID,dr):
    if d: rm[f].add(j)
for f,s in rm.items(): F["kq"][f]=[int(x) for j,r in enumerate(np.array(F["kq"][f]).reshape(-1,12)) if j not in s for x in r]
# 破線
L=T["lanes"]; H=defaultdict(list)
for i,l in enumerate(L):
    if l.get("na"): continue
    p=l["p"]; s=arc(p); t=np.arange(0,s[-1]+.01,1.); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.gradient(a[:,[0,2]],axis=0) if len(a)>1 else np.zeros((1,2)); v/=np.maximum(np.hypot(*v.T),1e-9)[:,None]
    for n in range(len(t)): H[int(a[n,0]//4),int(a[n,2]//4)].append((i,t[n],a[n],v[n],s[-1]))
B=marksio.load(D); TR=np.load("/tmp/w/cenline.npy"); ky=lambda X:np.round(X.mean(1)[:,[0,2]]*20).astype(np.int64)@np.array([1,10**7]); off=set(); nb=0; N=len(TR)//2
for n in range(N):
    c=(TR[n].mean(0)+TR[n+N].mean(0))/2; r=l_=None
    for a in(-1,0,1):
        for b in(-1,0,1):
            for i,t,p,v,Lg in H.get((int(c[0]//4)+a,int(c[2]//4)+b),()):
                d=c-p
                if abs(d[1])>1 or abs(d[0]*v[0]+d[2]*v[1])>.6: continue
                la=d[0]*v[1]-d[2]*v[0]
                if .9<la<2.4: r=(i,t,v,Lg)
                elif -2.4<la<-.9: l_=(i,t,v,Lg)
    if r and l_ and r[2]@l_[2]>.9:
        nb+=1
        if r[1]%10>=5 and r[1]<r[3]-20: off.update(ky(TR[[n,n+N]]).tolist())
kr=[a+b*10**7 for a in(-1,0,1) for b in(-1,0,1)]; kb=ky(B).tolist(); old=set(ky(marksio.load(O)).tolist()); kill=np.array([any(k+r in off for r in kr) and k not in old for k in kb]); print("同じ向きの車線の境 m",nb,"消す三角形",kill.sum())
if "fix" in _a: J=json.load(open(D+"/traffic.json")); lnio.save(D,J,NL); json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); marksio.save(D,B[~kill])
