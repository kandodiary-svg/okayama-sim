import sys,pickle,numpy as np
sys.path.insert(0,"/home/claude/okayama-sim/tools/pipeline")
import nav_road as nr
def load():
    try: return pickle.load(open("/home/claude/tl/osm.pkl","rb"))
    except Exception: pass
    osm=nr.load_osm("/home/claude/tl"); W=[];N=[]
    for e in osm:
        if e["type"]=="way" and "geometry" in e and all(e["geometry"]): W.append(dict(id=e["id"],tags=e.get("tags",{}),nodes=e["nodes"],xy=np.array([nr.proj(g["lat"],g["lon"]) for g in e["geometry"]])))
        elif e["type"]=="node": N.append(dict(id=e["id"],tags=e.get("tags",{}),xy=nr.proj(e["lat"],e["lon"])))
    pickle.dump((W,N),open("/home/claude/tl/osm.pkl","wb")); return W,N
