"""交差点の線だけを、建物の印（走行格子の 1m の印）の外へ押し出す。端は動かさない。だめなら元の版の形に戻す: python3 bldgconn.py DATA 元のDATA [fix]"""
import sys,os,json,base64,zlib,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__))]; import ln; from lnio import save
R=os.environ.get("REPO","/home/claude/okayama-sim"); G=json.load(open(R+"/data/scene.json"))["drive"]; b=zlib.decompress(base64.b64decode(open(R+"/data/geo_drive.txt").read())); n=G["nx"]*G["nz"]
BB=np.unpackbits(np.frombuffer(b[3*n:3*n+G["brow"]*G["bnz"]],np.uint8).reshape(G["bnz"],G["brow"]),axis=1).astype(bool); X0,Z0=G["x0"],G["z0"]
inb=lambda x,z:BB[np.clip(np.floor(z-Z0).astype(int),0,BB.shape[0]-1),np.clip(np.floor(x-X0).astype(int),0,BB.shape[1]-1)]
def rs(p,st=.5): d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=np.linspace(0,d[-1],max(4,int(d[-1]/st)+1)); return np.stack([np.interp(q,d,p[:,k]) for k in range(3)],1),q
hits=lambda p:float(inb(*rs(p)[0][:,[0,2]].T).sum())*.5
def rad(p):
    x=rs(p,.4)[0][:,[0,2]]; k=3
    if len(x)<2*k+1: return 99.
    a,b_,c=x[:-2*k],x[k:-k],x[2*k:]; A,B,CC=[np.hypot(*v.T) for v in(b_-a,c-b_,c-a)]; s=np.abs((b_-a)[:,0]*(c-a)[:,1]-(b_-a)[:,1]*(c-a)[:,0])/2; return float((A*B*CC/np.maximum(4*s,1e-9)).min())
T,T0=ln.load(_a[1]),ln.load(_a[2]); L,C=T["lanes"],T["conns"]; C0=T0["conns"]; nl=len(L); new={}; W=[(dx,dz) for r in(1,1.6,2.2) for dx,dz in((r*np.cos(t),r*np.sin(t)) for t in np.arange(0,6.28,.39))]; W=np.array(W); nw=W/np.hypot(*W.T)[:,None]
tot=[0,0]; rep=[]
for i,c in enumerate(C):
    if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    h0=hits(c["p"]); 
    if h0<1: continue
    tot[0]+=1; r0=rad(c["p"]); cand=[(h0,r0,"そのまま",None)]
    if i<len(C0) and np.hypot(*(C0[i]["p"][0]-c["p"][0])[[0,2]])<.4 and np.hypot(*(C0[i]["p"][-1]-c["p"][-1])[[0,2]])<.4: cand.append((hits(C0[i]["p"]),rad(C0[i]["p"]),"元の形",C0[i]["p"]))
    p,q=rs(c["p"]); w=np.clip(np.minimum(q,q[-1]-q)/2.5,0,1)[:,None]
    for it in range(200):
        f=np.zeros((len(p),2)); 
        for (dx,dz),u in zip(W,nw): m=inb(p[:,0]+dx*.9,p[:,2]+dz*.9); f-=m[:,None]*u
        l=np.hypot(*f.T)[:,None]; f=np.where(l>0,f/np.maximum(l,1e-9),0); f=np.stack([np.convolve(np.pad(f[:,k],3,mode="edge"),np.ones(7)/7,"valid") for k in(0,1)],1); p[:,[0,2]]+=f*.05*w; p[1:-1]=p[1:-1]*.8+(p[:-2]+p[2:])*.1
        if it%20==19: cand.append((hits(p),rad(p),"押し出し%d"%it,p.copy()))
    lim=min(r0,3.0)-.1; ok=[k for k in cand if k[1]>=lim] or cand; best=min(ok,key=lambda k:(round(k[0]),-min(k[1],5)))
    if best[3] is not None and best[0]<h0: new[i]=best[3]
    tot[1]+=min(best[0],h0)>=1; rep.append((i+nl,h0,round(r0,1),best[2],best[0],round(best[1],1),*c["p"][len(c["p"])//2][[0,2]].round().tolist()))
print("1m 以上かかる線",tot[0],"→",tot[1]); [print(*r) for r in rep]
if len(_a)>3: save(_a[1],json.load(open(_a[1]+"/traffic.json")),{("conns",i):v for i,v in new.items()})
