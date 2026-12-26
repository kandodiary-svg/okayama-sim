from net7 import *
G=pickle.load(open("/tmp/gd.pkl","rb")); G.scene=json.load(open(tl.DATA+"/scene.json")); G.isc=G.scene["isects"]; phases(G); print(len(G.stub))
byK=defaultdict(list); st=Counter(); ex=defaultdict(list)
for c in G.Cn:
    if c["node"][0]=="K" and "din" in c and G.L[c["a"]]["sig"]: byK[c["node"]].append(c)
for K,C in byK.items():
    for i,a in enumerate(C):
        for b in C[:i]:
            if a["a"]==b["a"]: continue
            A,B=G.L[a["a"]]["sig"],G.L[b["a"]]["sig"]
            if A["ph"]!=B["ph"] : continue
            h=headE(G.L[a["a"]]["p"])@headE(G.L[b["a"]]["p"]); 
            if h<-.6 and ("r" in(a["k"],b["k"])): continue
            if not crossxy(a["p"],b["p"]): continue
            k=("同じ口" if a["din"]==b["din"] else "別の口",a["k"]+b["k"]); st[k]+=1; ex[k].append((A["g"],A["ph"],round(float(h),2),a["p"][len(a["p"])//2].round().tolist(),G.apP[a["din"]],G.apP[b["din"]],a["dout"]==b["dout"]))
print(st); [print(k,v[:4]) for k,v in ex.items()]
