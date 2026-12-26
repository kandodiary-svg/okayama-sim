"""車の量の見積もりに要る traffic.json だけを書く: python3 flow1.py 出力先"""
from net9 import *
import shutil
o=sys.argv[1]; os.makedirs(o,exist_ok=True); G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.scene=json.load(open(D_+"/scene.json")); G.isc=G.scene["isects"]; f_="/home/claude/tl/flow.json"
if len(sys.argv)>2: G.dem=json.load(open(f_)); assert len(G.dem)==len(G.L); phases(G); peds(G,o); G.scr={g for i,(g,q) in enumerate(G.badped) for h,p in G.badped[:i] if g==h and np.hypot(*(q.mean(0)-p.mean(0)))<15 and abs((q[-1]-q[0])@(p[-1]-p[0]))<.9*np.hypot(*(q[-1]-q[0]))*np.hypot(*(p[-1]-p[0]))}; print("スクランブル",G.scr)
phases(G)
if len(sys.argv)>2: offsets(G)
G.scene["isects"]=G.iscs; traffic(G,o); json.dump(G.scene,open(o+"/scene.json","w")); log("ok")
