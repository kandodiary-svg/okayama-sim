"""段 6 の終わりだけをやり直す（むだな大回りをやめる・建物にかからない・つなぎ線・よけ合い・高さ）。入力 g6s.pkl"""
from clean import *
from net5 import detour
def re_(G): G.Cn=[c for c in G.Cn if "din" not in c]; conns(G)
G=pickle.load(open("/home/claude/tl/g6s.pkl","rb")); detour(G); G.Cn=[c for c in G.Cn if "din" not in c]; drop_void(G); lanefix(G); uncrossL(G); spread(G); conns(G); mouths(G); G.Cn=[c for c in G.Cn if "din" not in c]; conns(G); mouths(G,2.3); re_(G); keepin(G); joints(G,1); mouthsAny(G); re_(G); keepin(G); joints(G,2); mouthsAny(G); re_(G); syncLY(G); uncross(G); uncross(G); keepin(G); uncross(G); heights(G,False); relax(G); relax(G); keepin(G); uncross(G); joints(G,3); uncross(G); joints(G,4); uncross(G); last(G)
pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); log("saved")
