from net5 import *
G=pickle.load(open("/home/claude/tl/g4.pkl","rb")); detour(G)
for d,o in G.det: print(d,o,G.E[d>>1]["rank"],round(G.E[d>>1]["L"]),round(G.E[o>>1]["L"]),np.round(G.nxy[G.nto(d)]).tolist())
