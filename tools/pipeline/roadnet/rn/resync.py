from clean import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); H=pickle.load(open("/home/claude/tl/g6s.pkl","rb"))
for ci,Y in G.LY.items():
    for i,l in Y["lanes"].items() if isinstance(Y["lanes"],dict) else enumerate(Y["lanes"]): l["p"]=np.asarray(H.LY[ci]["lanes"][i]["p"],float).copy()
hs={(l["d"],l["k"],l["id"]):(l["sa"],l["sb"]) for l in H.L}
for l in G.L:
    q=hs.get((l["d"],l["k"],l["id"]))
    if q: l["sa"],l["sb"]=q
del H; syncLY(G); pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); log("resynced")
