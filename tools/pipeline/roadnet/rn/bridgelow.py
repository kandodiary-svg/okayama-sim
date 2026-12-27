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
for k,b in enumerate(J["b"]):
    m=I[:,0]==k; L=len(b["p"])//3; u=np.zeros(L); np.maximum.at(u,I[m,1],low[m]); u=np.maximum(u,np.maximum(np.r_[u[1:],0],np.r_[0,u[:-1]])); u=np.minimum(u,.9)
    if u.max()>.005: b["u"]=[int(np.ceil(v*100-1e-6)) for v in u]; n+=1; mx=max(mx,u.max())
print("点",len(P),"路面が見つかった",int(ok.sum()),"下敷きが路面より上",int((ok&(low>.035)).sum()),"下げる橋",n,"最大",round(mx,2))
if len(A)>3: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
