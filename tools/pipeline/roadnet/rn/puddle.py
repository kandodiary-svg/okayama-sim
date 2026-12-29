"""描く地面が、その場の水面より低い所（水の色が見える所）を、かたまりごとに数える: python3 puddle.py DIR(g_rl10) REPO"""
import sys,json,zlib,base64,numpy as np
from collections import deque
W,R=sys.argv[1:3]; j=json.load(open(W+"/g_rl10.json")); nx,nz,x0,z0,st=j["nx"],j["nz"],j["x0"],j["z0"],j["step"]; N=nx*nz
G=np.fromfile(W+"/g_rl10.g","<i2").reshape(nz,nx)/100.
raw=zlib.decompress(base64.b64decode(open(R+"/data/geo_ground.txt").read().strip())); WL=np.frombuffer(raw,np.int16,N,N*5).reshape(nz,nx)
M=WL[:-1,:-1]!=-32768; y=WL[:-1,:-1]/100.
c=np.stack([G[:-1,:-1],G[:-1,1:],G[1:,:-1],G[1:,1:]]); vis=M&(c.min(0)<y-.01); 
L=np.zeros(M.shape,int); out=[]; n=0
for a,b in zip(*np.nonzero(vis)):
    if L[a,b]: continue
    n+=1; L[a,b]=n; q=deque([(a,b)]); cs=[]
    while q:
        p=q.popleft(); cs.append(p)
        for da in(-1,0,1):
            for db in(-1,0,1):
                e=(p[0]+da,p[1]+db)
                if 0<=e[0]<nz-1 and 0<=e[1]<nx-1 and vis[e] and not L[e]: L[e]=n; q.append(e)
    cs=np.array(cs); out.append((len(cs),x0+4*cs[:,1].mean()+2,z0+4*cs[:,0].mean()+2,len(cs)/((np.ptp(cs,0)+1).prod()),float((y[cs[:,0],cs[:,1]]-c[:,cs[:,0],cs[:,1]].mean(0)).mean())))
s=np.array([o[0] for o in out]); print("水の升",int(M.sum()),"見える升",int(vis.sum()),"かたまり",len(out),[(k,int(((s>=k)&(s<k2)).sum())) for k,k2 in((1,3),(3,6),(6,12),(12,30),(30,100),(100,1e9))])
np.save(W+"/pudL.npy",L); json.dump([[int(o[0])]+[round(v,2) for v in o[1:]] for o in out],open(W+"/pud.json","w"))
print([o for o in out if abs(o[1]-1700)<90 and abs(o[2]-2800)<90])
