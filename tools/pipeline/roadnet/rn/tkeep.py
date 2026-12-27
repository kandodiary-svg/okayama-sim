from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); log("load"); P0={j:c["p"] for j,c in enumerate(G.Cn)}; keepin(G); pickle.dump(([(P0[j],c["p"]) for j,c in enumerate(G.Cn) if c["p"] is not P0[j]]),open("/tmp/keep.pkl","wb")); heights(G); pickle.dump(as_T(G),open("/tmp/t5u.pkl","wb")); log("ok")
