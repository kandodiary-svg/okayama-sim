"""unsink.py で上げた車線のうち、下に本物の路面がある所は元の高さへ戻し、本物の路面の上に浮いた板（kq）を外す
python3 resink.py OLD(上げる前) DATA SHOWN [fix]"""
import sys,json,numpy as np; _a=sys.argv; sys.path[:0]=['/tmp/w','/home/claude/tl','/home/claude/tl/rn']; import tl,ln,lnio,surf
A=tl.load(_a[1]); B=tl.load(_a[2]); V,M,K=surf.load(_a[3]); R=(M==0)&(K==0); RV=V[R]; one=np.ones(len(RV),bool)
def arc(p): return np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
J=[]; P=[]
for t in('lanes','conns'):
    for i,(p,q) in enumerate(zip(A[t],B[t])):
        p,q=p['p'],q['p']; s=arc(p); u=arc(q); y=np.interp(u*(s[-1]/max(u[-1],1e-6)),s,p[:,1]); 
        if (q[:,1]-y).max()>.08: J.append((t,i,y)); P.append(np.c_[q,y])
n=[len(p) for p in P]; X=np.vstack(P); lo=surf.near(RV,one,X[:,[0,3,2]]); hi=surf.near(RV,one,X[:,:3]); g=(X[:,1]-X[:,3]>.05)&(np.abs(lo)<.15)&~(np.abs(hi)<.12); NL={}; o=0; c=0; ends={}
for (t,i,y),k in zip(J,n):
    m=g[o:o+k].copy(); q=X[o:o+k,:3].copy(); o+=k
    if not m.any(): continue
    # 戻す所と戻さない所が細かく入れ替わらないよう、はさまれた 3 点以内も戻す
    for a in range(k):
        if not m[a] and m[max(0,a-3):a].any() and m[a+1:a+4].any(): m[a]=True
    # 元の高さが 2m で 12% を超えて折れる所（穴）は、上げたままにする
    u=arc(q); sl=lambda h:max([abs(np.interp(d+2,u,h)-np.interp(d,u,h))/2 for d in np.arange(0,max(u[-1]-2,.1),.5)]); a=0
    while a<k:
        if not m[a]: a+=1; continue
        e=a
        while e+1<k and m[e+1]: e+=1
        lo_,hi_=max(0,a-5),min(k,e+6); f=lambda h:np.abs(np.diff(np.interp(np.arange(u[lo_],max(u[hi_-1],u[lo_]+2.1),2.),u,h))).max(initial=0)/2
        if f(y)>max(.12,f(q[:,1])+.02): m[a:e+1]=False
        a=e+1
    if not m.any(): continue
    w=m.astype(float); w=np.maximum(w,np.r_[w[1:],0]*.5); w=np.maximum(w,np.r_[0,w[:-1]]*.5); q[:,1]=q[:,1]*(1-w)+y*w; NL[t,i]=q; c+=m.sum()
print("戻す線",len(NL),"点",c)
# 端がつながる線の高さを合わせる
from collections import defaultdict; T=ln.load(_a[2]); L=T["lanes"]; Q=lambda i:NL.get(("lanes",i),L[i]["p"]); n1=0
for i,c in enumerate(T["conns"]):
    q=NL.get(("conns",i),c["p"]).copy(); da,db=Q(c["a"])[-1,1]-q[0,1],Q(c["b"])[0,1]-q[-1,1]
    if max(abs(da),abs(db))>.02 and max(abs(da),abs(db))<2: s=arc(q); w=s/max(s[-1],1e-6); q[:,1]+=da*(1-w)+db*w; NL["conns",i]=q; n1+=1
print("端の高さを合わせた線",n1)
F=json.load(open(_a[2]+"/roadfix.json")); F0=json.load(open(_a[1]+"/roadfix.json"))["kq"]; C=[];ID=[]
for f,a in F["kq"].items():
    fx,fz=map(int,f[5:].split("_")); old=len(F0.get(f,[])); a=np.array(a).reshape(-1,12)
    if a[:old//12].ravel().tolist()!=F0.get(f,[]): print("並びが違う",f)
    for j in range(old//12,len(a)):
        q=a[j].reshape(4,3).astype(float); q[1:]+=q[0]; q=np.c_[q[:,0]/100+fx*800+400,q[:,1]/1000,q[:,2]/100+fz*800+400]; c4=q.mean(0); C.append(np.vstack([c4,q*.8+c4*.2])); ID.append((f,j))
C=np.array(C); print("足した板",len(C)); h=surf.near(RV,one,C.reshape(-1,3)).reshape(-1,5); up=(~np.isnan(h)&(h<-.06)&(h>-1.3)); dr=up.sum(1)>=5
# 上げたままの車線の下の板は残す
KE=[]; o=0
for (t,i,y),k in zip(J,n):
    x=X[o:o+k]; o+=k; q=NL.get((t,i),x[:,:3]); KE.append(q[q[:,1]-x[:,3]>.08])
KE=np.vstack(KE); GR=defaultdict(list)
for q in KE: GR[int(q[0]//3),int(q[2]//3)].append(q)
kp=np.array([any(abs(q[0]-c[0,0])+abs(q[2]-c[0,2])<4 and abs(q[1]-c[0,1])<.3 for a in(-1,0,1) for b in(-1,0,1) for q in GR.get((int(c[0,0]//3)+a,int(c[0,2]//3)+b),())) for c in C]); print("残す板",(dr&kp).sum()); dr&=~kp
print("本物の路面の上に浮く板",dr.sum(),"面積中央",np.median([1]))
rm=defaultdict(set)
for (f,j),d in zip(ID,dr):
    if d: rm[f].add(j)
for f,s in rm.items(): F["kq"][f]=[int(x) for j,r in enumerate(np.array(F["kq"][f]).reshape(-1,12)) if j not in s for x in r]
if "fix" in _a: TT=json.load(open(_a[2]+"/traffic.json")); lnio.save(_a[2],TT,NL); json.dump(F,open(_a[2]+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
