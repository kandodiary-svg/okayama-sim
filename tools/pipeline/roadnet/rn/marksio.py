"""白線の三角形をまとめて読み書きする（geo_road@* の後ろに置かれている mark/paint）"""
import json,zlib,base64,numpy as np
def load(D):
    s=json.load(open(D+"/scene.json")); B={}; T=[]; col=set()
    for c in s["chunks"]:
        if c["layer"]!="mark": continue
        assert c["mat"]=="paint"; f=c["file"]
        if f not in B: B[f]=zlib.decompress(base64.b64decode(open(D+"/"+s["files"][f]["file"]).read().strip()))
        T.append(np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"]))
    return np.concatenate(T)
def save(D,A):
    s=json.load(open(D+"/scene.json")); F=s["files"]; B={}; CH=[c for c in s["chunks"] if c["layer"]!="mark"]; W=dict(pos=6,col=4,nrm=4,uvi=4,uv=4,tid=1); by={}
    for c in s["chunks"]: by.setdefault(c["file"],[]).append(c)
    for f in {c["file"] for c in s["chunks"] if c["layer"]=="mark"}:
        b=zlib.decompress(base64.b64decode(open(D+"/"+F[f]["file"]).read().strip())); m0=min(c["pos"] for c in by[f] if c["layer"]=="mark"); o=max([c[a]+c["count"]*W.get(a,4) for c in by[f] if c["layer"]!="mark" for a in c if a in W or a=="sh"],default=0); b=bytearray(b)
        if o<=m0+3: b=b[:m0]
        else:      # 白線の後ろに、ほかの物が足されている
            for c in by[f]:
                if c["layer"]=="mark":
                    for a in("pos","col","nrm"): n=c["count"]*W[a]; b[c[a]:c[a]+n]=bytes(n)
        B[f]=b
    m=A.mean(1); g=lambda k,n:np.floor(m[:,k]/n).astype(int); tx,tz,cx,cz=g(0,800),g(2,800),g(0,400),g(2,400); order=np.lexsort((m[:,2],m[:,0],cz,cx)); keys=np.stack([cx,cz],1)[order]; br=np.nonzero((np.diff(keys,axis=0)!=0).any(1))[0]+1; lost=0
    for idx in np.split(order,br):
        f=f"road@{tx[idx[0]]}_{tz[idx[0]]}"
        if f not in F: lost+=len(idx); continue
        if f not in B: B[f]=bytearray(zlib.decompress(base64.b64decode(open(D+"/"+F[f]["file"]).read().strip())))
        t=A[idx].reshape(-1,3); org=np.round((t.max(0)+t.min(0))/2,3); sl=float(np.abs(t-org).max()/32760); q=np.round((t-org)/sl).astype(np.int16); b=B[f]
        while len(b)%4: b.append(0)
        pos=len(b); b+=q.tobytes()
        while len(b)%4: b.append(0)
        col=len(b); b+=np.tile(np.array([234,234,229,255],np.uint8),len(t)).tobytes(); nrm=len(b); b+=np.tile(np.array([0,127,0,0],np.uint8),len(t)).tobytes()
        CH.append(dict(layer="mark",mat="paint",file=f,count=len(t),origin=[float(x) for x in org],scale=sl,pos=pos,col=col,nrm=nrm))
    for f,b in B.items():
        z=base64.b64encode(zlib.compress(bytes(b),9)); open(D+"/"+F[f]["file"],"wb").write(z); F[f]=dict(F[f],raw=len(b),size=len(z))
    s["chunks"]=CH; json.dump(s,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); print("白線の三角形",len(A),"書けなかった",lost,"ファイル",len(B))
