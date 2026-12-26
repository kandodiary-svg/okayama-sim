"""城下の北の出口: 並ぶ 2 車線の始まりが 1.9m しか離れていないので、右の車線の始まりを 1.3m 右へ（つなぎ線の終わりも）: python3 shirosita.py DATA fix"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64
D=_a[1]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]; X=31698; ed=[]
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; sm=lambda t:t*t*(3-2*t)
assert abs(L[X]["p"][0][0]-991.2)<.2; p=L[X]["p"].copy(); d=al(p); p[:,0]+=1.3*(1-sm(d/d[-1])); ed.append(("lanes",X,p))
for j,c in enumerate(C):
    if c["b"]==X and not c.get("na"): q=c["p"].copy(); d=al(q); q[:,0]+=1.3*sm(np.clip((d-d[-1]+20)/20,0,1)); ed.append(("conns",j,q))
M=J["pts"]["n"]; bt=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
for c in range(3):
    o=c*4*M; A[:,c]=sum(bt[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
add=[]; pos=M
for g,i,q in ed: r=np.round(q*100).astype(np.int64); J[g][i]["o"]=pos; J[g][i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r)
A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":")); print("動かした",len(ed))
