from net9 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.scene=json.load(open(D_+"/scene.json")); G.isc=G.scene["isects"]; G.dem=json.load(open("/home/claude/tl/flow.json"))
if len(G.dem)!=len(G.L): G.dem=None
phases(G); peds(G,"/tmp"); G.scr={g for i,(g,q) in enumerate(G.badped) for h,p in G.badped[:i] if g==h and crossxy(q,p)}; print(G.scr,[ (g,q.mean(0).round().tolist()) for g,q in G.badped]); phases(G); print([G.iscs[g]["phs"] for g in G.scr]); peds(G,"/tmp"); print([(g,q.mean(0).round().tolist()) for g,q in G.badped])
