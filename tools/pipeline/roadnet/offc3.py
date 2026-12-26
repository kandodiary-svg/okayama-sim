"""路面の無い所（線路の敷石を除く）を通る交差点の線: python3 offc3.py data|pkl"""
import pickle,sys,numpy as np,audit,ln
from collections import defaultdict
T=pickle.load(open(sys.argv[1],"rb")) if sys.argv[1].endswith("pkl") else ln.load(sys.argv[1]); L=T["lanes"]; C=T["conns"]; c=audit.samp(C,1.0); q=audit.bits(c["x"],c["z"]); x,z=np.asarray(c["x"]),np.asarray(c["z"])
i=np.floor((x+4048)/.5).astype(int); j=np.floor((z+4692)/.5).astype(int); ok=(i>=0)&(j>=0)&(i<audit.NX//2)&(j<audit.NZ//2); r=np.zeros(len(x),bool); u=j[ok]*(audit.NX//2)+i[ok]; r[ok]=(audit.TR[u>>3]>>(u&7))&1
inr=(np.abs(x-1600)<5600)&(np.abs(z)<4650)
off=((q&7)==0)&~r&inr; n=np.bincount(c["id"],off,len(C)); big=np.array([L[k["a"]]["c"] in "tps" and L[k["b"]]["c"] in "tps" for k in C])
for a in (3,5,10,20): print("路面なし",a,"m 以上",int((n>=a).sum()),"大通りどうし",int(((n>=a)&big).sum()),end=" | ")
print(); R=sorted(((int(n[i]),C[i]["k"],L[C[i]["a"]]["c"]+L[C[i]["b"]]["c"],C[i]["a"],C[i]["b"],np.round([x[(c["id"]==i)&off].mean(),z[(c["id"]==i)&off].mean()]).tolist()) for i in np.nonzero(n>=12)[0]),reverse=True)
for r in R[:45]: print(r)
