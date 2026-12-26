"""fin7 の後: 手で直す所。福島橋本線の南行き（国道250号の橋の下）を、北行きのすぐ東を通ってまっすぐくぐる線にする
   （OSM では橋の床の東の端を回る別の線になっていて、歩道の上を通り、橋の床へ上がっていた。今までの版の線と同じ所を通す）"""
import sys,pickle,numpy as np; sys.path[:0]=["/home/claude/tl/rn","/home/claude/tl"]
from fin6 import as_T,resample
src=sys.argv[1] if len(sys.argv)>1 else "/home/claude/tl/g6.pkl"; G=pickle.load(open(src,"rb"))
def near(x,z,d,t): return min((i for i,l in enumerate(G.L)),key=lambda i:np.hypot(*(G.L[i]["p"][d]-(x,z)))+t(G.L[i]))
i=next(i for i,l in enumerate(G.L) if np.hypot(*(l["p"][-1]-(1096.5,1033.2)))<1 and np.hypot(*(l["p"][0]-(1104,974.9)))<1); l=G.L[i]
def smooth(P,n=60):   # Catmull-Rom
    P=np.asarray(P,float); Q=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]; o=[]
    for a in range(1,len(Q)-2):
        t=np.linspace(0,1,12,endpoint=False)[:,None]; o.append(.5*((2*Q[a])+(-Q[a-1]+Q[a+1])*t+(2*Q[a-1]-5*Q[a]+4*Q[a+1]-Q[a+2])*t*t+(-Q[a-1]+3*Q[a]-3*Q[a+1]+Q[a+2])*t**3))
    return np.r_[np.concatenate(o),[P[-1]]]
def res(p,h):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=max(1,int(round(s[-1]/h))); u=np.linspace(0,s[-1],n+1); return np.c_[np.interp(u,s,p[:,0]),np.interp(u,s,p[:,1])]
p=l["p"]; y=np.asarray(l["y"],float); k=int(np.argmin(np.abs(p[:,1]-1003))); h=np.hypot(*(p[1]-p[0]))
A=smooth(np.r_[[p[k-6],p[k-3],p[k]],[(1091.2,1009.5),(1089.7,1014.8),(1088.4,1020.0),(1087.3,1025.0)]]); A=res(A[A[:,1]>p[k,1]],h)
new=np.r_[p[:k+1],A]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(new,axis=0).T))]
prof=lambda q:np.interp(q[:,1],[p[k,1],1007,1011,1014,1018,1022,1027,1030,1034,1040],[y[k],4.6,4.15,3.8,3.65,3.65,3.6,3.7,4.3,5.0])
l["y"]=np.r_[y[:k+1],prof(A)]; l["p"]=new; print("車線",i,len(p),"→",len(new),new[-1])
for j,c in enumerate(G.Cn):
    if c["a"]!=i: continue
    b=G.L[c["b"]]; e=b["p"][0]; ye=float(b["y"][0]); d0=new[-1]-new[-2]; d0/=np.hypot(*d0); d1=b["p"][1]-b["p"][0]; d1/=np.hypot(*d1); D=np.hypot(*(e-new[-1]))
    t=np.linspace(0,1,60)[:,None]; q0=new[-1]; q1=q0+d0*D*.45; q2=e-d1*D*.35; q=(1-t)**3*q0+3*(1-t)**2*t*q1+3*(1-t)*t*t*q2+t**3*e; q=res(q,1.0); v=np.linspace(0,1,len(q)); c["p"]=q; c["y"]=np.maximum(prof(q)*(1-v)+ye*v,0)*1.; c["y"][0]=l["y"][-1]; c["y"][-1]=ye; c.pop("lvcut",None); print("つなぎ",j,q.round(1).tolist()[::4],c["y"].round(1).tolist()[::2])
# 同じ口から同じ道へ並んで進む線の間が、交差点の中でせまくなる所: まっすぐな方の線に合わせて、となりを同じ間で引き直す
from collections import defaultdict
gp=defaultdict(list)
for j,c in enumerate(G.Cn):
    a,b=G.L[c["a"]],G.L[c["b"]]; gp[a["d"],b["d"]].append(j)
def tan_(p): t=np.gradient(p,axis=0); return t/(np.hypot(*t.T)[:,None]+1e-9)
def bend(p): t=np.diff(p,axis=0); a=np.arctan2(t[:,1],t[:,0]); return np.abs((np.diff(a)+np.pi)%(2*np.pi)-np.pi).sum()
nf=0
for js in gp.values():
    for x in js:
        for y_ in js:
            a,b=G.Cn[x],G.Cn[y_]
            if G.L[b["a"]]["k"]!=G.L[a["a"]]["k"]+1 or G.L[b["b"]]["k"]!=G.L[a["b"]]["k"]+1: continue
            P,Q=np.asarray(a["p"],float),np.asarray(b["p"],float)
            if min(len(P),len(Q))<4: continue
            lat=lambda P,Q,i,j_: abs((Q[i]-P[i])@np.array([-(P[j_]-P[i])[1],(P[j_]-P[i])[0]]))/(np.hypot(*(P[j_]-P[i]))+1e-9)
            w0,w1=lat(P,Q,0,1),lat(P,Q,-1,-2); dm=np.hypot(P[:,None,0]-Q[None,:,0],P[:,None,1]-Q[None,:,1]).min(1).min()
            if dm>=min(w0,w1,2.9)-.3: continue
            ref,oth=(a,b) if bend(P)<=bend(Q) else (b,a); R=res(np.asarray(ref["p"],float),1.0); O=np.asarray(oth["p"],float); t=tan_(R); nn=np.c_[-t[:,1],t[:,0]]; u=np.linspace(0,1,len(R))[:,None]
            e0=O[0]-R[0]; e1=O[-1]-R[-1]; l0,l1=e0@nn[0],e1@nn[-1]; q=R+nn*(l0*(1-u)+l1*u); q=q+(O[0]-q[0])*(1-u)+(O[-1]-q[-1])*u; q=res(q,1.0)
            so=np.r_[0,np.cumsum(np.hypot(*np.diff(O,axis=0).T))]; oth["y"]=np.interp(np.linspace(0,so[-1],len(q)),so,np.asarray(oth["y"],float)); oth["p"]=q; nf+=1; print("  並びを直す",a["k"],q[len(q)//2].round().tolist(),"間",round(float(dm),2),"→",round(float(np.hypot(R[:,None,0]-q[None,:,0],R[:,None,1]-q[None,:,1]).min(1).min()),2),"曲がり",round(float(np.degrees(bend(O)))),"→",round(float(np.degrees(bend(q)))))
print("並びを直した線",nf)
pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); print("saved8")
