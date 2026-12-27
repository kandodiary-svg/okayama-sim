from net7 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); phases(G)
from collections import Counter as C_
n=C_(len(I["phs"]) for I in G.iscs if I.get("phs")); print(n); m=[min(I["phs"]) for I in G.iscs if I.get("phs")]; print("min green <17",sum(x<17 for x in m)); 
for g in(89,8,62): print(g,G.iscs[g].get("phs"),[(d,ph,G.E[d>>1]["rank"]) for d,(gg,ph) in G.apP.items() if gg==g])
