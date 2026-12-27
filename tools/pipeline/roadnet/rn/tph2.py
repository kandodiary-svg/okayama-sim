from net7 import *
import net7
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.scene=json.load(open('/home/claude/old_wt/data'+"/scene.json")); G.isc=G.scene["isects"]
for m,s in ((11,0),(11,32),(16,32),(20,32)):
    net7.MRGL=m; net7.STUBL=s; phases(G); I=[i["phs"] for i in G.iscs if i.get("phs")]
    q=[(i,I_["phs"]) for i,I_ in enumerate(G.iscs) if I_.get("phs") and len(I_["phs"])>4]; print(m,s,"信号",len(I),"現示の数",Counter(len(x) for x in I),"最短の青 <10:",sum(min(x)<8 for x in I),"stub",len(G.stub),G.iscs[223].get("phs"))
