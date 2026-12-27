from net5 import *
G=pickle.load(open("/home/claude/tl/g4.pkl","rb")); log("load")
G.pkpos={}; G.LY={}; G.pocket={}; G.lr={}
bg=[ci for ci in range(len(G.ch)) if G.X[ci]["big"]]
for ci,(y,p,l) in pmap(layout_i,bg,G): G.lr.update(l)
pockets(G); log("bg")
for ci,(y,p,l) in pmap(layout_i,range(len(G.ch)),G): G.LY[ci]=y; G.pkpos.update(p)
G.pkw={d:q["w"] for d,q in G.pkpos.items()}; log("layout")
for x in("trimE","trimS"): assert hasattr(G,x)
pickle.dump(G,open("/home/claude/tl/"+(sys.argv[1] if len(sys.argv)>1 else "g4n.pkl"),"wb"),4); log("dump")
lanes_of(G); import wave
R,t=wave.run_(G); print("km",t/1000,"runs",len(R),"1m",sum(r[0]>=1 for r in R),"2m",sum(r[0]>=2 for r in R)); S=[]
for r in R:
    if all(np.hypot(r[3][0]-q[0],r[3][1]-q[1])>40 for q in S): S.append(r[3]); print(r) if len(S)<30 else 0
print("places",len(S)); json.dump(S,open("/tmp/wave2.json","w")); G.Cn=[]; pickle.dump(as_T0(G),open("/home/claude/tl/tq.pkl","wb"))
