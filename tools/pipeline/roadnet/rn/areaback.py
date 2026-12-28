"""ある場所のまわりの車線と線を、前の版の形・信号の位置・wz・bs へまとめて戻す（つながる物も）: python3 areaback.py 前のND ND x,z 半径 [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio
O,D=sys.argv[1:3]; q=np.array([float(v) for v in sys.argv[3].split(",")]); R=float(sys.argv[4]); JA=json.load(open(O+"/traffic.json")); J=json.load(open(D+"/traffic.json")); A=ln.load(O); B=ln.load(D); C=J["conns"]
df=lambda k,i:A[k][i]["p"].shape!=B[k][i]["p"].shape or np.abs(A[k][i]["p"]-B[k][i]["p"]).max()>.005
nr=lambda k,i:np.hypot(B[k][i]["p"][:,0]-q[0],B[k][i]["p"][:,2]-q[1]).min()<R
L={i for i in range(len(J["lanes"])) if nr("lanes",i) and df("lanes",i)}; K={i for i in range(len(C)) if nr("conns",i) and df("conns",i)}
while 1:
    n=len(L)+len(K); K|={i for i,c in enumerate(C) if (c["a"] in L or c["b"] in L) and df("conns",i)}
    L|={l for i in K for l in(C[i]["a"],C[i]["b"]) if df("lanes",l)}
    if n==len(L)+len(K): break
print("車線",len(L),"線",len(K),sorted(L)[:20]); ids=K|{i for i,c in enumerate(C) if nr("conns",i)}
if "fix" in sys.argv:
    new={("lanes",i):A["lanes"][i]["p"] for i in L}; new.update({("conns",i):A["conns"][i]["p"] for i in K})
    for i in L:
        if "sig" in JA["lanes"][i]: J["lanes"][i]["sig"]=JA["lanes"][i]["sig"]
    for i in ids:
        if JA["conns"][i].get("bs"): C[i]["bs"]=JA["conns"][i]["bs"]
        else: C[i].pop("bs",None)
    t=lambda w:w[0] in ids and w[1] in ids or w[0] in K or w[1] in K; J["wz"]=sorted([w for w in J["wz"] if not t(w)]+[w for w in JA["wz"] if t(w)]); lnio.save(D,J,new); print("wz",len(J["wz"]))
