"""横断歩道の歩行者信号だけを決め直す（go8.sh の後。g9.pkl が同じ版の時だけ）: python3 pedsig.py DATA"""
import sys; sys.path[:0]=["/home/claude/tl/rn","/home/claude/tl"]; import net9,net7,pickle,json,copy
D=sys.argv[1]; G=pickle.load(open("/home/claude/tl/g9.pkl","rb")); I=json.load(open(D+"/scene.json"))["isects"]; o=[(list(q["phs"]),q["off"]) if "phs" in q else None for q in G.iscs]
net7.phases(G); print("現示が同じ",sum(1 for a,b in zip(G.iscs,I) if list(a.get("phs",[]))==list(b.get("phs",[]))),"/",len(I)); G.iscs=I; net9.peds(G,D)
