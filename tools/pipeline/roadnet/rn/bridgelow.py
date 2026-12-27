"""橋の床版の下敷き（BridgeKit）が、画面の路面より上に出ない高さまで下げる量を、橋の点ごとに bridges.json の u（cm）へ書く: python3 bridgelow.py DATA SHOWN.npz [fix]"""
import sys,json,numpy as np; A=sys.argv; D,N=A[1:3]; J=json.load(open(D+"/bridges.json")); z=np.load(N); V=z["v"]; M=z["m"]; K=z["k"]
S=[];I=[]
for k,b in enumerate(J["b"]):
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; wl=np.array(b["wl"])/100; wr=np.array(b["wr"])/100
    for i in range(len(p)):
        for f in(-1,-.5,0,.5,1):
            o=np.arange(-wl[i]+.6,wr[i]-.55,.4); S.append(np.c_[p[i,0]+t[i,1]*o+t[i,0]*f,np.full(len(o),p[i,1]),p[i,2]-t[i,0]*o+t[i,1]*f]); I.append(np.full((len(o),2),(k,i)))
P=np.vstack(S); I=np.vstack(I); src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]; g=dict(R=V[(M==0)&((K==0)|(K==5))].astype(np.float64),P=P,np=np); exec(src,g); h=g["mx"]
ok=(h>-.35)&(h<.9); low=np.where(ok,np.maximum(0,-.06-(h-.025)),0); n=0; mx=0
# 車線の下に路面が無く、下敷きが路面の代わりになっている所は下げない（くぼみになり、車が浮いて見える）
sys.path[:0]=["/home/claude/tl"]; import ln,collections; T=ln.load(D); Q=[]
for q in T["lanes"]+T["conns"]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.stack([np.interp(t+.3,s,p[:,k])-np.interp(t-.3,s,p[:,k]) for k in(0,2)],1); v/=np.hypot(*v.T)[:,None]+1e-9
    for o in(-.9,0,.9): Q.append(np.c_[a[:,0]-v[:,1]*o,a[:,1],a[:,2]+v[:,0]*o].astype(np.float32))
Q=np.vstack(Q); C=set(); 
for b in J["b"]:
    for x,_,zz in np.array(b["p"],float).reshape(-1,3):
        for a_ in(-1,0,1):
            for b_ in(-1,0,1): C.add((int(x//10)+a_)*100000+int(zz//10)+b_)
Q=Q[np.isin((Q[:,0]//10).astype(int)*100000+(Q[:,2]//10).astype(int),np.fromiter(C,int))].astype(np.float64); g=dict(R=V[(M==0)&((K==0)|(K==5))].astype(np.float64),P=Q,np=np); exec(src,g); hq=g["mx"]; Q=Q[(hq<-.35)|(hq>.9)]; G_=collections.defaultdict(list)
for r in Q: G_[(int(r[0]//4),int(r[2]//4))].append(r)
hole=[]
for b in J["b"]:
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; H=np.zeros(len(p),bool); wl=np.array(b["wl"])/100; wr=np.array(b["wr"])/100
    for i in range(len(p)):
        r_=int(max(wl[i],wr[i])//4)+1
        for a_ in range(-r_,r_+1):
            for b_ in range(-r_,r_+1):
                for r in G_.get((int(p[i,0]//4)+a_,int(p[i,2]//4)+b_),()):
                    vx,vz=r[0]-p[i,0],r[2]-p[i,2]; l=vx*t[i,1]-vz*t[i,0]
                    if abs(r[1]-p[i,1])<.9 and abs(vx*t[i,0]+vz*t[i,1])<2.1 and -wl[i]<l<wr[i]: H[i]=True
    hole.append(H)
print("路面の無い車線の点",len(Q),"下げない橋の点",int(sum(h.sum() for h in hole)))
for k,b in enumerate(J["b"]):
    m=I[:,0]==k; L=len(b["p"])//3; u=np.zeros(L); np.maximum.at(u,I[m,1],low[m]); u=np.maximum(u,np.maximum(np.r_[u[1:],0],np.r_[0,u[:-1]])); u=np.minimum(u,.9); u[hole[k]]=0
    if u.max()>.005: b["u"]=[int(np.ceil(v*100-1e-6)) for v in u]; n+=1; mx=max(mx,u.max())
print("点",len(P),"路面が見つかった",int(ok.sum()),"下敷きが路面より上",int((ok&(low>.035)).sum()),"下げる橋",n,"最大",round(mx,2))
if len(A)>3: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
