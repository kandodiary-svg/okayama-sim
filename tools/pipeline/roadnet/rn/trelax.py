from net6 import *
import time
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.Cn=[c for c in G.Cn if "din" not in c]; conns(G); t=time.time(); relax(G); print(time.time()-t); pickle.dump([c["p"] for c in G.Cn],open("/tmp/cn.pkl","wb"))
T=pickle.load(open("/home/claude/tl/t5.pkl","rb")); T["conns"]=[dict(p=np.insert(c["p"],1,(G.L[c["a"]]["y"][-1]+G.L[c["b"]]["y"][0])/2,1),k=c["k"],a=c["a"],b=c["b"],node=c["node"]) for c in G.Cn]; pickle.dump(T,open("/tmp/t5r.pkl","wb"))
