"""路面電車のレールの上（中心から 1.2m 以内）に足した板（roadfix.json の kq）を外し、前からある板は前の高さへ戻す: python3 kqrail.py ND OLD_ND"""
import sys,json,zlib,base64,numpy as np; ND,OD=sys.argv[1:3]; s=json.load(open(ND+"/scene.json")); f=s["files"]["track"]["file"]; r=open("/home/claude/rl10/data/"+f,"rb").read(); r=zlib.decompress(r if f.endswith(".bin") else base64.b64decode(r))
q=np.concatenate([np.frombuffer(r,"<i2",c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"]) for c in s["chunks"] if c["layer"]=="track" and c["mat"]=="rail"]); e=np.concatenate([q[:,a]*(1-t)+q[:,b]*t for a,b in((0,1),(1,2),(2,0)) for t in np.linspace(0,1,24)]); e=np.unique(np.round(e[:,[0,2]]*4).astype(np.int64),axis=0)/4.; g=lambda x,z:np.floor(x/8).astype(np.int64)*100003+np.floor(z/8).astype(np.int64); K=g(e[:,0],e[:,1]); o=np.argsort(K); e=e[o];K=K[o]
R=json.load(open(ND+"/roadfix.json")); O=json.load(open(OD+"/roadfix.json"))["kq"]; rm=bk=0
def quads(a): a=np.array(a,dtype=np.int64).reshape(-1,12); p=a.reshape(-1,4,3).copy(); p[:,1:]+=p[:,:1]; return a,p
for t,l in R["kq"].items():
    m=t[5:].split("_"); ox,oz=int(m[0])*800+400,int(m[1])*800+400; a,p=quads(l); x=p[:,:,0]/100+ox; z=p[:,:,2]/100+oz; old={}
    if t in O:
        b,w=quads(O[t]); old={tuple(v[:,[0,2]].ravel().tolist()):i for i,v in enumerate(w)}
    keep=np.ones(len(a),bool); ch=False
    for i in range(len(a)):
        x0,x1,z0,z1=x[i].min()-.3,x[i].max()+.3,z[i].min()-.3,z[i].max()+.3; hit=False
        for cx in range(int(x0//8),int(x1//8)+1):
            for cz in range(int(z0//8),int(z1//8)+1):
                k=cx*100003+cz; u,v=np.searchsorted(K,k),np.searchsorted(K,k,"right"); c=e[u:v]; hit|=bool(((c[:,0]>x0)&(c[:,0]<x1)&(c[:,1]>z0)&(c[:,1]<z1)).any())
        if not hit: continue
        j=old.get(tuple(p[i][:,[0,2]].ravel().tolist()))
        if j is None: keep[i]=False; rm+=1; ch=True
        elif (a[i]!=b[j]).any(): a[i]=b[j]; bk+=1; ch=True
    if ch: R["kq"][t]=a[keep].ravel().tolist()
json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("レールの上から外した板",rm,"前の高さへ戻した板",bk)
