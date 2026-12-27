from net5 import *
G=pickle.load(open("/home/claude/tl/g4.pkl","rb")); detour(G)
for x in G.det: print(x[2],np.asarray(x[3]).round().tolist(),"残り",len(G.MV[x[0]]))
for k in (1930020632,974602084,1930021294): print(k,k in G.sigK,G.sigK.get(k),G.cen.get(k) if hasattr(G.cen,"get") else G.cen[k])
print([o for o,_,_ in G.MV[36660]],G.E[36660>>1]["rank"],G.E[15018>>1]["L"])
