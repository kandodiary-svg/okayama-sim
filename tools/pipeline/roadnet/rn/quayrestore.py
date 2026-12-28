"""quayclip で寄せた点を元へ戻す（横だけ動いた路面の点）: python3 quayrestore.py 寄せる前ND ND"""
import sys,json,zlib,base64,collections,numpy as np
A,B=sys.argv[1:3]; sa=json.load(open(A+"/scene.json")); sb=json.load(open(B+"/scene.json")); by=collections.defaultdict(list); n=0
ka={(c["file"],c["mat"],c["pos"]):c for c in sa["chunks"] if c["layer"]=="road"}
for c in sb["chunks"]:
    if c["file"].startswith("road@") and c["layer"]=="road" and c["mat"] in("asphalt","color","paving","island"): by[c["file"]].append(c)
rd=lambda p:bytearray(zlib.decompress(base64.b64decode(open(p).read().strip())))
for f,L in by.items():
    pa,pb=A+"/"+sa["files"][f]["file"],B+"/"+sb["files"][f]["file"]
    if open(pa).read()==open(pb).read(): continue
    a,b=rd(pa),rd(pb); ch=0
    for c in L:
        d=ka[(f,c["mat"],c["pos"])]; assert d["count"]==c["count"]; g=lambda q:np.frombuffer(q,np.int16,c["count"]*3,c["pos"]).reshape(-1,3)
        p,q=g(a),g(b).copy(); k=(p[:,1]==q[:,1])&((p[:,0]!=q[:,0])|(p[:,2]!=q[:,2]))
        if k.any(): q[k]=p[k]; b[c["pos"]:c["pos"]+c["count"]*6]=q.astype("<i2").tobytes(); ch+=int(k.sum())
    if ch: open(pb,"w").write(base64.b64encode(zlib.compress(bytes(b),9)).decode()); n+=ch
print("戻した点",n)
