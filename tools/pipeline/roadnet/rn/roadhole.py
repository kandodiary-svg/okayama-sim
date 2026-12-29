"""大通りの車線の帯（幅 3.3m。となりの車線とのすき間 2.4m までも含む）の中で、路面・歩道・島の面が無い穴を数える: python3 roadhole.py ND SHOWN.npz OUT.json [並列]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
from PIL import Image,ImageDraw,ImageFilter; from multiprocessing import Pool
ND,S,OUT=sys.argv[1:4]; T=ln.load(ND); L,C=T["lanes"],T["conns"]; q=4; TS=400; z=np.load(S); m=z["m"]<=3; V=z["v"][m].astype(np.float32); del z
A=[(l["p"]) for l in L if l["c"] in "tps" and not l.get("na")]+[c["p"] for c in C if c["k"]=="s" and not c.get("na") and L[c["a"]]["c"] in "tps" and L[c["b"]]["c"] in "tps"]
pts=np.concatenate([p[:,[0,1,2]] for p in A]); lo=V[:,:,[0,2]].min(1); hi=V[:,:,[0,2]].max(1); tiles=sorted({(int(a),int(b)) for a,b in np.floor(pts[:,[0,2]]/TS)})
box=[(p[:,0].min(),p[:,0].max(),p[:,2].min(),p[:,2].max()) for p in A]
def lab(M):
    H,W=M.shape; ids=np.zeros_like(M,int); out=[]; ys,xs=np.nonzero(M); left=set(zip(ys.tolist(),xs.tolist()))
    while left:
        s=left.pop(); st=[s]; c=[s]
        while st:
            y,x=st.pop()
            for n in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if n in left: left.discard(n); st.append(n); c.append(n)
        out.append(c)
    return out
def one(t):
    x0,z0=t[0]*TS,t[1]*TS; N=TS*q; pad=0; B=Image.new("L",(N,N)); d=ImageDraw.Draw(B); hs=[]
    for p,b in zip(A,box):
        if b[1]<x0-4 or b[0]>x0+TS+4 or b[3]<z0-4 or b[2]>z0+TS+4: continue
        d.line([((x-x0)*q,(zz-z0)*q) for x,zz in p[:,[0,2]]],fill=255,width=int(3.3*q),joint="curve"); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; u=np.arange(0,s[-1],4.); hs.append(np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1))
    if not hs: return []
    hs=np.concatenate(hs); hs=hs[(hs[:,0]>x0-9)&(hs[:,0]<x0+TS+9)&(hs[:,2]>z0-9)&(hs[:,2]<z0+TS+9)]
    if not len(hs): return []
    B=B.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)); k=np.nonzero((lo[:,0]<x0+TS)&(hi[:,0]>x0)&(lo[:,1]<z0+TS)&(hi[:,1]>z0))[0]; W=V[k]
    G={}; [G.setdefault((int(a//8),int(b//8)),[]).append(y) for a,y,b in hs]; c=W.mean(1); R=Image.new("L",(N,N)); d=ImageDraw.Draw(R)
    for v,(a,y,b) in zip(W,c):
        i,j=int(a//8),int(b//8); near=[h for e in(-1,0,1) for f in(-1,0,1) for h in G.get((i+e,j+f),())]
        if near and min(abs(y-h) for h in near)>1.2 and np.abs(v[:,1].max()-v[:,1].min())<4: continue
        d.polygon([((p[0]-x0)*q,(p[2]-z0)*q) for p in v],fill=255,outline=255)
    H=(np.asarray(B)>0)&(np.asarray(R)==0); H=np.asarray(Image.fromarray((H*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)))>0; out=[]
    for c in lab(H):
        if len(c)<q*q*.5: continue
        a=np.array(c); out.append([round(float(x0+(a[:,1].mean()+.5)/q),1),round(float(z0+(a[:,0].mean()+.5)/q),1),round(len(c)/q/q,1),[[int(x),int(y)] for y,x in c] if len(sys.argv)>5 else 0,x0,z0])
    return out
if __name__=="__main__":
    with Pool(int(sys.argv[4]) if len(sys.argv)>4 else 3) as p: R=[h for r in p.imap_unordered(one,tiles,4) for h in r]
    R.sort(key=lambda h:-h[2]); a=np.array([h[2] for h in R]); print(ND,"穴",len(R),"面積",round(a.sum()),"m2  >2m2",int((a>2).sum()),">10m2",int((a>10).sum())); print([h[:3] for h in R[:40]]); json.dump(R,open(OUT,"w"))
