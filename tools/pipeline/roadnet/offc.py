import pickle,sys,numpy as np,audit
from collections import defaultdict
T=pickle.load(open("t5.pkl","rb")); c=audit.samp(T["conns"],1.0); q=audit.bits(c["x"],c["z"]); off=(q&7)==0
n=np.bincount(c["id"],off,len(T["conns"])); print("路面の無い所を 5m 以上通るつなぎ線",(n>=5).sum(),"10m 以上",(n>=10).sum())
g=defaultdict(list)
for i in np.nonzero(n>=8)[0]: C=T["conns"][i]; g[C["node"]].append((int(n[i]),C["k"],C["p"][len(C["p"])//2][[0,2]].round().tolist()))
for k,v in sorted(g.items(),key=lambda q:-len(q[1]))[:40]: print(k,len(v),max(v))
