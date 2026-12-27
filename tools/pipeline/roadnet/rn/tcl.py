from clean import *
from net5 import detour
G=pickle.load(open("/home/claude/tl/g6s.pkl","rb")); detour(G); G.Cn=[c for c in G.Cn if "din" not in c]; drop_void(G); lanefix(G)
