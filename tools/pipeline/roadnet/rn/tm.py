from clean import *
from net5 import detour
G=pickle.load(open("/home/claude/tl/g6s.pkl","rb")); detour(G); G.Cn=[c for c in G.Cn if "din" not in c]; drop_void(G); lanefix(G); conns(G); mouths(G); G.Cn=[c for c in G.Cn if "din" not in c]; conns(G); mouths(G,2.3); G.Cn=[c for c in G.Cn if "din" not in c]; conns(G)
for l in G.L: l["y"]=np.zeros(len(l["p"]))
for c in G.Cn: c["y"]=np.zeros(len(c["p"]))
pickle.dump(as_T(G),open("/tmp/t5m.pkl","wb")); log("ok")
