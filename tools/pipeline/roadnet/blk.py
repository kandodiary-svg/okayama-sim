"""車線・交差点の線が、建物・塀の升を通る所: python3 blk.py data|pkl"""
import os,sys,json,base64,zlib,numpy as np,pickle,ln,audit
D="/home/claude/old_wt/data"; sc=json.load(open(D+"/scene.json"))["drive"]; raw=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/geo_drive.txt").read().strip())),np.uint8); n=sc["nx"]*sc["nz"]; K=raw[n*2:n*3]; B=raw[n*3:n*3+sc["brow"]*sc["bnz"]]; o=n*3+sc["brow"]*sc["bnz"]; up=np.zeros(n,bool); up[np.frombuffer(raw[o:o+sc["up"]*4].tobytes(),"<i4")]=True
def kind(x,z):
    i=np.floor((x-sc["x0"])/sc["step"]).astype(int); j=np.floor((z-sc["z0"])/sc["step"]).astype(int); ok=(i>=0)&(j>=0)&(i<sc["nx"])&(j<sc["nz"]); r=np.zeros(len(x),int); q=j[ok]*sc["nx"]+i[ok]; r[ok]=np.where(up[q],1,K[q]); return r
def block(x,z):
    i=np.floor((x-sc["x0"])/sc["bstep"]).astype(int); j=np.floor((z-sc["z0"])/sc["bstep"]).astype(int); ok=(i>=0)&(j>=0)&(i<sc["bnx"])&(j<sc["bnz"]); r=np.zeros(len(x),bool); r[ok]=(B[j[ok]*sc["brow"]+(i[ok]>>3)]>>(7-(i[ok]&7)))&1; return r
if __name__=="__main__":
    T=pickle.load(open(sys.argv[1],"rb")) if sys.argv[1].endswith("pkl") else ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]
    for nm,S in(("車線",L),("交差点の線",C)):
        c=audit.samp(S,0.5); x,z=np.asarray(c["x"]),np.asarray(c["z"]); k=kind(x,z); b=(k!=1)&(block(x,z)|(k==9)); m=np.bincount(c["id"],b,len(S)); big=np.array([(s["c"] if nm=="車線" else L[s["a"]]["c"]) in "tps" for s in S])
        print(nm,"建物・塀 1m以上",int((m>=2).sum()),"大通り",int(((m>=2)&big).sum()),"3m以上",int((m>=6).sum()),"大通り",int(((m>=6)&big).sum()))
        R=sorted(((float(m[i])/2,bool(big[i]),int(i),S[i].get("k"),np.round([x[(c["id"]==i)&b].mean(),z[(c["id"]==i)&b].mean()]).tolist()) for i in np.nonzero(m>=6)[0]),key=lambda r:(-r[1],-r[0]))
        for r in R[:14]: print("  ",r)
