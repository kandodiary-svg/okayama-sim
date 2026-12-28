"""大きな路面の三角形を、なめらかな面から離れる辺で割る（白線と車輪が路面の下に入るのを防ぐ）: python3 splitroad.py DATA CLEARDIR 辺.json
辺は rn/edge.js が書き出す。同じ辺を持つ隣の三角形も一緒に割るので、すき間は開かない。元の三角形の番号は変えない（足した分は塊の後ろ）。clear.json の番号も合わせる"""
import sys,json,zlib,base64,numpy as np; from collections import defaultdict
D,CD,EJ=sys.argv[1:4]; s=json.load(open(D+"/scene.json")); F=s["files"]; E=json.load(open(EJ)); cl=json.load(open(CD+"/clear.json")); br=json.load(open(CD+"/bridges.json")); W=dict(pos=6,col=4,nrm=4,uvi=4,uv=4)
KN={"layer","mat","file","count","origin","scale","page","roof"}|set(W); by=defaultdict(list)
for c in s["chunks"]:
    if c["file"].startswith("road@"): by[c["file"]].append(c); assert set(c)<=KN,set(c)-KN
B={f:bytearray(zlib.decompress(base64.b64decode(open(D+"/"+F[f]["file"]).read().strip()))) for f in by}
ch={}; key=lambda v:np.floor(np.round(v[...,[0,2]]*100)/5+.5).astype(np.int64)   # 5cm、上下は見ない（段が違っても同じ所で割る）
V={}
for f,L in by.items():
    for c in L:
        if c["layer"]=="road" and c["mat"] in("asphalt","color","paving"): V[f+":"+str(c["pos"])]=(c,np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"]))
ek=lambda a,b:(a,b) if a<b else (b,a); S=set()
for l in E.values():
    a=np.floor(np.array(l).reshape(-1,2,2)/5+.5).astype(np.int64)
    for u,w in a.tolist(): S.add(ek(tuple(u),tuple(w)))
SKIP=json.load(open(sys.argv[4])) if len(sys.argv)>4 else []
print("割る辺",len(S)); n0=n1=0; nk=0; NEW={}
for k,(c,v) in V.items():
    q=key(v); f=c["file"]; H=(q[...,0]*73856093)^(q[...,1]*83492791)
    if not hasattr(sys,"_hs"): sys._hs=np.array(sorted({(a[0]*73856093)^(a[1]*83492791) for e in S for a in e}),np.int64)
    cand=np.nonzero(np.isin(H,sys._hs).sum(1)>=2)[0]
    if SKIP and len(cand):      # 割った三角形が、とがったり消えたりした所は割らない（3 つ目が 1 なら舗装も）
        w=v[cand]; lo=w.min(1); hi=w.max(1); ng=np.zeros(len(cand),bool); A,B_,C_=w[:,0],w[:,1],w[:,2]; dd=(B_[:,2]-C_[:,2])*(A[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A[:,2]-C_[:,2]); dd=np.where(np.abs(dd)<1e-9,1e-9,dd); bx=(lo[:,0].min(),hi[:,0].max(),lo[:,2].min(),hi[:,2].max())
        for e_ in SKIP:
            x_,z_=e_[:2]
            if (len(e_)<3 or not e_[2]) and c["mat"]!="paving" or x_<bx[0] or x_>bx[1] or z_<bx[2] or z_>bx[3]: continue
            a_=((B_[:,2]-C_[:,2])*(x_-C_[:,0])+(C_[:,0]-B_[:,0])*(z_-C_[:,2]))/dd; b_=((C_[:,2]-A[:,2])*(x_-C_[:,0])+(A[:,0]-C_[:,0])*(z_-C_[:,2]))/dd; ng|=(a_>=-.01)&(b_>=-.01)&(a_+b_<=1.01)
        cand=cand[~ng]
    dead=set(cl["chunks"].get(k,[])); col=np.frombuffer(B[f],np.uint8,c["count"]*4,c["col"]).reshape(-1,3,4) if "col" in c else None; nrm=np.frombuffer(B[f],np.uint8,c["count"]*4,c["nrm"]).reshape(-1,3,4) if "nrm" in c else None
    P=np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3).copy(); add=[]; src=[]; nd=[]
    for t in cand.tolist():
        K=[tuple(x) for x in q[t].tolist()]; m=[ek(K[j],K[(j+1)%3]) in S for j in range(3)]
        if not any(m): continue
        n0+=1; p=P[t].astype(np.int64); M=[((p[j]+p[(j+1)%3])>>1) for j in range(3)]; a,b,c_=p
        if all(m): T=[(a,M[0],M[2]),(M[0],b,M[1]),(M[2],M[1],c_),(M[0],M[1],M[2])]
        elif sum(m)==1: j=m.index(True); T=[(p[j],M[j],p[(j+2)%3]),(M[j],p[(j+1)%3],p[(j+2)%3])]
        else:
            j=m.index(False); x,y,z=p[j],p[(j+1)%3],p[(j+2)%3]; mx,my=M[(j+1)%3],M[(j+2)%3]; T=[(z,my,mx),(x,y,mx),(x,mx,my)]
        P[t]=np.array(T[0]); 
        for u in T[1:]:
            if t in dead: nd.append(len(P)+len(add))
            add.append(np.array(u)); src.append(t)
    if not add: continue
    n1+=len(add); nk+=1; P=np.concatenate([P,np.array(add,np.int16)]); NEW[k]=(P.astype(np.int16),None if col is None else np.concatenate([col,col[src]]),None if nrm is None else np.concatenate([nrm,nrm[src]])); 
    if nd: cl["chunks"][k]=sorted(list(dead)+nd)
print("割った三角形",n0,"増えた",n1,"塊",nk)
RM={}; r0=r1=0
for f,L in by.items():
    if not any(f+":"+str(c["pos"]) in NEW for c in L if c["layer"]=="road"): continue
    o=B[f]; b=bytearray(); r0+=len(o)
    for c in L:
        k=f+":"+str(c["pos"]); nw=NEW.get(k) if c["layer"]=="road" else None; at={}
        for a in [a for a in("pos","col","nrm","uvi","uv") if a in c]:
            d=bytes(o[c[a]:c[a]+c["count"]*W[a]]) if nw is None else dict(pos=nw[0],col=nw[1],nrm=nw[2])[a].tobytes()
            while len(b)%4: b.append(0)
            at[a]=len(b); b+=d
        if nw is not None: c["count"]=len(nw[0])*3
        nkey=f+":"+str(at["pos"]); RM[k]=nkey; c.update(at)
    r1+=len(b); z=base64.b64encode(zlib.compress(bytes(b),9)); open(D+"/"+F[f]["file"],"wb").write(z); F[f]=dict(F[f],raw=len(b),size=len(z))
cl["chunks"]={RM.get(k,k):v for k,v in cl["chunks"].items()}; xc=br.get("xcut",{}); br["xcut"]={RM.get(k,k):v for k,v in xc.items()}
json.dump(s,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(cl,open(D+"/clear.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(br,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":")); print("大きさ",r0,"→",r1)
