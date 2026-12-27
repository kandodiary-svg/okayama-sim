"""橋の下をくぐる道の高さを直す: くぐる道の路面のこぶを平らにし、上の橋の床版を 1.2m → 0.5m に薄くして、車が通れるすき間を作る: python3 yfix.py DATA"""
import sys,json,zlib,base64,numpy as np
D=sys.argv[1]; s=json.load(open(D+"/scene.json")); F=s["files"]
# 平らにする: (x0,z0)→(x1,z1) の線に沿った帯（半幅 w）で、上限 lim より低い路面を、高さの折れ線 [(t,y)…] まで下げる
FLAT=[((-3146,4107.2),(-3084,4111.8),9,3.2,[(0,1.1),(.10,1.15),(.3,1.4),(.60,1.4),(.72,1.35),(.9,1.4),(1,1.6)]),
      ((6652,684),(6637,732),9,4.75,[(0,1.45),(.25,1.7),(.5,1.9),(.75,2.0),(1,2.0)]),
      ((3594.8,-1994),(3596.8,-1934),8.5,2.45,[(0,.85),(.2,.85),(.5,.5),(.7,.15),(.92,-.25),(1,-.3)])]
THIN=[(3583,3610,-1992,-1934),(-3143,-3126,4090,4118),(-3108,-3088,4090,4118)]
def rd(c,b): return np.frombuffer(b,np.int16,c["count"]*3,c["pos"]).reshape(-1,3)*c["scale"]+np.array(c["origin"])
B={}; n1=n2=0
def buf(f):
    if f not in B: B[f]=bytearray(zlib.decompress(base64.b64decode(open(D+"/"+F[f]["file"]).read().strip())))
    return B[f]
def box(c): m=32767*c["scale"]; o=c["origin"]; return o[0]-m,o[0]+m,o[2]-m,o[2]+m
def hit(c,x0,x1,z0,z1): a=box(c); return a[0]<x1 and a[1]>x0 and a[2]<z1 and a[3]>z0
R=[c for c in s["chunks"] if c["layer"] in("road","mark","bridge") and "pos" in c and c["file"].startswith("road@")]
def wr(c,v):
    b=buf(c["file"]); q=np.round((v-np.array(c["origin"]))/c["scale"]); assert np.abs(q).max()<=32767,(c["file"],np.abs(q).max()); b[c["pos"]:c["pos"]+c["count"]*6]=q.astype(np.int16).tobytes(); c["_e"]=1
for p,q,w,lim,pr in FLAT:
    p,q=np.array(p,float),np.array(q,float); u=q-p; L=np.hypot(*u); u/=L; n=np.array([-u[1],u[0]])
    for c in R:
        if c["layer"]=="bridge" or not hit(c,min(p[0],q[0])-w,max(p[0],q[0])+w,min(p[1],q[1])-w,max(p[1],q[1])+w): continue
        v=rd(c,buf(c["file"])).copy(); m=v[:,[0,2]]-p; t=m@u/L; k=(t>0)&(t<1)&(np.abs(m@n)<w)&(v[:,1]<lim); y=np.interp(t,[a for a,_ in pr],[b for _,b in pr])+(.013 if c["layer"]=="mark" else 0); g=k&(v[:,1]>y+.02)
        if g.any(): v[g,1]=y[g]; wr(c,v); n1+=int(g.sum())
for x0,x1,z0,z1 in THIN:
    top=[]
    for c in R:
        if c["layer"]=="road" and hit(c,x0,x1,z0,z1): v=rd(c,buf(c["file"])).reshape(-1,3,3); a=v.mean(1); top.append(v[(v[...,0].max(1)>x0)&(v[...,0].min(1)<x1)&(v[...,2].max(1)>z0)&(v[...,2].min(1)<z1)])
    V=np.concatenate(top)
    def deck(x,z):
        a,b,c=V[:,0],V[:,1],V[:,2]; d=(b[:,2]-c[:,2])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,2]-c[:,2]); bad=np.abs(d)<1e-6; d=np.where(bad,1,d); e=.02; r=[]
        u=((b[:,2]-c[:,2])*(x-c[:,0])+(c[:,0]-b[:,0])*(z-c[:,2]))/d; w=((c[:,2]-a[:,2])*(x-c[:,0])+(a[:,0]-c[:,0])*(z-c[:,2]))/d; k=(u>-e)&(w>-e)&(u+w<1+e)&~bad; return u[k]*a[k,1]+w[k]*b[k,1]+(1-u[k]-w[k])*c[k,1]
    for c in R:
        if c["layer"]!="bridge" or not hit(c,x0,x1,z0,z1): continue
        v=rd(c,buf(c["file"])).copy(); g=np.nonzero((v[:,0]>x0)&(v[:,0]<x1)&(v[:,2]>z0)&(v[:,2]<z1))[0]; ch=False
        for i in g:
            h=deck(v[i,0],v[i,2]); h=h[(h-v[i,1]>.8)&(h-v[i,1]<1.6)]
            if len(h): v[i,1]=h.min()-.5; n2+=1; ch=True
        if ch: wr(c,v)
for c in R: c.pop("_e",None)
for f,b in B.items(): z=base64.b64encode(zlib.compress(bytes(b),9)); open(D+"/"+F[f]["file"],"wb").write(z); F[f]=dict(F[f],raw=len(b),size=len(z))
json.dump(s,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); print("平らにした点",n1,"薄くした床版の点",n2)
