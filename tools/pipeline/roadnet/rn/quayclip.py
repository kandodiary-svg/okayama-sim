"""護岸の線（quay.json）より外へ、短く張り出した舗装の角（わき道の口の切れ端）を、線の上へ寄せる: python3 quayclip.py REPO/data OUT_ND [fix]"""
import sys,json,zlib,base64,collections,re,numpy as np
D,O=sys.argv[1:3]; A=np.vstack([np.array(l).reshape(-1,6)/100 for l in json.load(open(D+"/quay.json"))["l"]]); G=collections.defaultdict(list); [G[(int(x//4),int(z//4))].append(i) for i,(x,z) in enumerate(A[:,[0,2]])]; H=np.array(sorted({(a+i)*100000+b+j for a,b in G for i in(-1,0,1) for j in(-1,0,1)}))
def push(P):      # 張り出した点の、戻す量（x,z）
    k=(np.floor(P[:,0]/4)*100000+np.floor(P[:,2]/4)).astype(np.int64); R=np.zeros((len(P),2)); 
    for n in np.nonzero(np.isin(k,H))[0]:
        x,y,z=P[n]; a,b=int(x//4),int(z//4); I=[i for u in(-1,0,1) for v in(-1,0,1) for i in G.get((a+u,b+v),())]
        if not I: continue
        q=A[I]; dx,dz=x-q[:,0],z-q[:,2]; o=dx*q[:,3]+dz*q[:,4]; t=np.abs(dx*q[:,4]-dz*q[:,3]); m=(t<1.2)&(np.abs(q[:,1]-y)<1.2)
        if not m.any(): continue
        j=np.nonzero(m)[0][np.abs(o[m]).argmin()]
        if .3<o[j]<4.2: R[n]=-(o[j]-.02)*q[j,3:5]
    return R
s=json.load(open(D+"/scene.json")); F=s["files"]; by=collections.defaultdict(list); [by[c["file"]].append(c) for c in s["chunks"] if c["file"].startswith("road@") and c["layer"]=="road" and c["mat"] in("asphalt","color","paving","island")]; n=0; ex=[]
for f,L in by.items():
    fn=D+"/"+F[f]["file"]; B=None; ch=False
    if not any(True for c in L): continue
    ix,iz=map(int,re.search(r"@(-?\d+)_(-?\d+)",f).groups())
    if not np.any((A[:,0]>ix*800-30)&(A[:,0]<ix*800+830)&(A[:,2]>iz*800-30)&(A[:,2]<iz*800+830)): continue
    B=bytearray(zlib.decompress(base64.b64decode(open(fn).read().strip())))
    for c in L:
        P=np.frombuffer(B,np.int16,c["count"]*3,c["pos"]).reshape(-1,3)*c["scale"]+np.array(c["origin"]); R=push(P); k=np.nonzero(np.abs(R).max(1)>0)[0]
        if not len(k): continue
        n+=len(k); ex+= [P[i].round().tolist() for i in k[:1]]; q=np.frombuffer(B,np.int16,c["count"]*3,c["pos"]).reshape(-1,3).copy(); q[k,0]=np.round((P[k,0]+R[k,0]-c["origin"][0])/c["scale"]); q[k,2]=np.round((P[k,2]+R[k,1]-c["origin"][2])/c["scale"]); B[c["pos"]:c["pos"]+c["count"]*6]=q.astype("<i2").tobytes(); ch=True
    if ch and "fix" in sys.argv: open(O+"/"+F[f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(B),9)).decode())
print("寄せた点",n,ex[:8])
