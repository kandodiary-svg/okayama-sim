"""交差点の中に残った短い車線（線路を横切る 城下の 3 本）を、前後のつなぎ線と 1 本にまとめる: python3 joinx.py DATA fix
（車線のままだと、交差点へ入る前に、線路の上と電車が見えず、線路の上で止まる）"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64
D=_a[1]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]; XS=(31697,24568,24569); N="K357191068"; old={"K3099875757",N}; new=[]
for X in XS:
    if J["lanes"][X].get("na"): continue
    for i,a in enumerate(C):
        if a["b"]!=X or a.get("na"): continue
        for o,b in enumerate(C):
            if b["a"]!=X or b.get("na"): continue
            p=np.vstack([a["p"],L[X]["p"][1:],b["p"][1:]]); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=np.r_[True,np.diff(d)>.05]; p,d=p[k],d[k]
            u=np.linspace(0,d[-1],max(3,int(d[-1]/2.5)+1)); q=np.stack([np.interp(u,d,p[:,c]) for c in range(3)],1)
            for _ in range(6): q[1:-1]=q[1:-1]*.5+(q[:-2]+q[2:])*.25
            kk=[z for z in(a["k"],b["k"]) if z!="s"]; new.append(({"a":a["a"],"b":b["b"],"k":kk[0] if kk else "s","v":min(a["v"],b["v"]),"node":N},q))
    J["lanes"][X]["na"]=1
    for j,c in enumerate(C):
        if X in(c["a"],c["b"]): J["conns"][j]["na"]=1
for j,c in enumerate(J["conns"]):
    if c["node"] in old: c["node"]=N
M=J["pts"]["n"]; bt=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
for c in range(3):
    o=c*4*M; A[:,c]=sum(bt[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
add=[]; pos=M
for c,q in new: r=np.round(q*100).astype(np.int64); c["o"]=pos; c["m"]=len(r); J["conns"].append(c); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r); print(c["a"],c["b"],c["k"],c["v"],len(r))
A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":"))
