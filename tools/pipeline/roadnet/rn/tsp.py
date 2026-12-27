from clean import *
G=pickle.load(open("/home/claude/tl/g6s.pkl","rb")); G.Cn=[c for c in G.Cn if "din" not in c]; drop_void(G); spread(G); log("ok")
for l in G.L: l["y"]=np.zeros(len(l["p"]))
for c in G.Cn: c["y"]=np.zeros(len(c["p"]))
pickle.dump(as_T(G),open("/tmp/t5m.pkl","wb")); log("ok")
