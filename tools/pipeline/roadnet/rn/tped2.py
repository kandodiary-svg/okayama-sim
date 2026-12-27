from net9 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.scene=json.load(open(D_+"/scene.json")); G.isc=G.scene["isects"]; G.dem=json.load(open("/home/claude/tl/flow.json")) 
if len(G.dem)!=len(G.L): G.dem=None
import net9
src=open('net9.py').read(); a='b=min(sc);'; assert src.count(a)==1
src=src.replace(a,a+' (b[0] and print("BAD",m.round().tolist(),K,g,I["phs"],sc,[(c["k"],c["a"],c["b"],sorted(G.cps.get(id(c),()))) for c in near[K]][:8]));').replace('if __name__','if 0 and __name__')
exec(compile(src,'n9x','exec'))
phases(G); os.makedirs("/tmp/pp",exist_ok=True); peds(G,"/tmp/pp")
