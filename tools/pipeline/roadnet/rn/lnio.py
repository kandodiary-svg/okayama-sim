"""traffic.json の線を書き換える道具"""
import json,zlib,base64,numpy as np
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def raw(D,J):
    M=J["pts"]["n"]; b=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
    for c in range(3):
        o=c*4*M; A[:,c]=sum(b[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
    return A
def save(D,J,new):
    """new: {(\"lanes\"|\"conns\", 番号): 線}。使われなくなった点は捨てて詰める"""
    A=raw(D,J); seg=[]; pos=0
    for g in("lanes","conns"):
        for i,e in enumerate(J[g]):
            p=new.get((g,i))
            if p is None: q=A[e["o"]:e["o"]+e["m"]]
            else: r=np.round(np.asarray(p)*100).astype(np.int64); q=np.vstack([r[:1],np.diff(r,axis=0)])
            e["o"]=pos; e["m"]=len(q); pos+=len(q); seg.append(q)
    A=np.vstack(seg); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); o=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
    open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(o.tobytes(),9)).decode()); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
