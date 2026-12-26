"""建物・塀にかかる線の数: bl3.py t5.pkl … [list]"""
import numpy as np,blk,audit,pickle,sys
for f in sys.argv[1:]:
    T=pickle.load(open(f,"rb")) if f.endswith("pkl") else __import__("ln").load(f)
    for nm in("lanes","conns"):
        L=T[nm]; c=audit.samp(L,0.5); x,z=np.asarray(c["x"]),np.asarray(c["z"]); k=blk.kind(x,z); r=((audit.bits(x,z)&7)!=0)|audit.tram(x,z); b=~r&(blk.block(x,z)|(k==9)); I=np.asarray(c["id"]); m=np.bincount(I,b,len(L)); j=np.nonzero(m>=6)[0]; print(f[-12:],nm,"1m",(m>=2).sum(),"3m",(m>=6).sum(),[(int(i),round(float(m[i])/2,1),[int(v) for v in np.asarray(L[i]["p"])[len(L[i]["p"])//2][[0,2]]]) for i in j[:: max(1,len(j)//6)]][:6])
