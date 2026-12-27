"""段 6 の終わりだけをやり直す（つなぎ線・よけ合い・高さ）。車線の形は g6.pkl のまま"""
from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.Cn=[c for c in G.Cn if "din" not in c]; conns(G); heights(G,False); relax(G); relax(G); heights(G)
pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); log("saved")
