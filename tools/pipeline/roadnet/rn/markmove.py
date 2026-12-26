"""(-860,283) の道の中央の破線を、直した車線 37022/37023 と向かいの車線の真ん中へ動かす: python3 markmove.py DATA"""
import sys,json,zlib,base64; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
D=_a[1]; T=ln.load(D); L=T["lanes"]; so=lambda q:q[np.argsort(q[:,0])]; q=so(np.concatenate([L[i]["p"] for i in(37022,37023)])); r=so(np.concatenate([L[i]["p"] for i in(29456,29457)]))
cen=lambda x:(np.interp(x,q[:,0],q[:,2])+np.interp(x,r[:,0],r[:,2]))/2
s=json.load(open(D+"/scene.json"))
for c in s["chunks"]:
    p=D+"/"+s["files"][c["file"]]["file"]
    if (c["layer"],c["mat"])!=("mark","paint") or "road@-2_0" not in p: continue
    b=bytearray(zlib.decompress(base64.b64decode(open(p).read().strip()))); a=np.frombuffer(b,np.int16,c["count"]*3,c["pos"]).reshape(-1,3).copy(); v=a*c["scale"]+np.array(c["origin"]); k=np.nonzero((v[:,0]>-912)&(v[:,0]<-829)&(np.abs(v[:,2]-283)<2.2))[0]
    if not len(k): continue
    x=v[k,0]; z=v[k,2]; o=np.array([(z[np.abs(x-x0)<.06].min()+z[np.abs(x-x0)<.06].max())/2 for x0 in x]); a[k,2]=np.round((cen(x)+z-o-c["origin"][2])/c["scale"]).astype(np.int16); b[c["pos"]:c["pos"]+c["count"]*6]=a.tobytes(); open(p,"w").write(base64.b64encode(zlib.compress(bytes(b),9)).decode()); print("動かした点",len(k),"最大",round(float(np.abs(cen(x)-o).max()),2))
