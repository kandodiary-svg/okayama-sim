"""unstand.py が消し過ぎた物を戻す: python3 unstandback.py ND ORIG OLD.npz : ORIG の形にはあって ND で潰れている三角形のうち、平らで、前の版にほぼ同じ高さの面があるか、同じ高さの車線が 4.5m 以内にある物"""
import sys,json,zlib,base64,ctypes,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,OR,OL=sys.argv[1:4]; C=ctypes.CDLL("/tmp/w/tearsee.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p); J=json.load(open(ND+"/scene.json")); K=json.load(open(OR+"/scene.json")); rd=lambda D,S,f:bytearray(zlib.decompress(base64.b64decode(open(D+"/"+S["files"][f]["file"]).read().strip())))
P=[]
for kd in("lanes","conns"):
    for l in ln.load(ND)[kd]:
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]>.3: t=np.arange(0,s[-1]+.4,.8); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); G={}
for i,k in enumerate(zip(np.floor(P[:,0]/5).astype(int).tolist(),np.floor(P[:,2]/5).astype(int).tolist())): G.setdefault(k,[]).append(i)
z=np.load(OL); S=np.ascontiguousarray(z["v"].reshape(-1,3,3)[z["m"]<=2],dtype="f4"); del z
B={};O={}; n=m_=0; ar=0; W=[]; LQ=[]
for a,b in zip(J["chunks"],K["chunks"]):
    if a["layer"]!="road" or a["mat"] not in("asphalt","paving") or "pos" not in a: continue
    f=a["file"]
    if f not in B: B[f]=[rd(ND,J,f),0]; O[f]=rd(OR,K,f)
    q=np.frombuffer(B[f][0],np.int16,a["count"]*3,a["pos"]).reshape(-1,3,3); r=np.frombuffer(O[f],np.int16,b["count"]*3,b["pos"]).reshape(-1,3,3); assert len(q)==len(r)
    d=np.nonzero((q[:,1]==q[:,0]).all(1)&(q[:,2]==q[:,0]).all(1)&~((r[:,1]==r[:,0]).all(1)&(r[:,2]==r[:,0]).all(1)))[0]
    if not len(d): continue
    m_+=len(d); T=r[d]*a["scale"]+np.array(a["origin"]); LQ.append((f,q,r,d,T))
c_=np.ascontiguousarray(np.concatenate([t[4].mean(1) for t in LQ])); o_=np.zeros(len(c_)); C.top(ctypes.c_long(len(S)),ip(S),ctypes.c_long(len(c_)),ip(np.ascontiguousarray(c_+np.array([0,-1.1,0]))),ip(o_)); a0=0
for f,q,r,d,T in LQ:
    c=c_[a0:a0+len(d)]; o=o_[a0:a0+len(d)]; a0+=len(d); nx=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); fl=np.abs(nx[:,1])/(np.linalg.norm(nx,axis=1)+1e-12); ok=np.abs(o-c[:,1])<.5
    for i,x in enumerate(c):
        if ok[i]: continue
        j=[e for u in(-1,0,1) for v in(-1,0,1) for e in G.get((int(x[0]//5)+u,int(x[2]//5)+v),())]; h=P[j]-x if j else np.zeros((0,3)); g=np.hypot(h[:,0],h[:,2])<4.5; h=np.abs(h[g,1]) if len(h) else h
        ok[i]=len(h) and h.min()<.3 and not ((h>.35)&(h<3)).any()
    if len(sys.argv)>4: x_,z_,r_=map(float,sys.argv[4].split(",")); ok=np.hypot(c[:,0]-x_,c[:,2]-z_)<r_   # x,z,r: この円の中は全部戻す
    ok&=fl>.96; k=d[ok]
    if len(k): q[k]=r[k]; B[f][1]=1; n+=len(k); e=np.abs(nx[ok,1])/2; ar+=e.sum(); W+=[(round(float(v),1),int(x[0]),int(x[2])) for v,x in zip(e,c[ok])]
for f,(b,c) in B.items():
    if c: open(ND+"/"+J["files"][f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(b),9)).decode())
print("潰れていた",m_,"戻した",n,"m2",round(ar),sorted(W,reverse=True)[:20])
