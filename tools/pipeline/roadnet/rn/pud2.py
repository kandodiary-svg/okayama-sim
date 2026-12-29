import json,zlib,base64,numpy as np
W="/tmp/w/r38";R="/home/claude/rl10"; j=json.load(open(W+"/g_rl10.json")); nx,nz,x0,z0=j["nx"],j["nz"],j["x0"],j["z0"]; N=nx*nz
G=np.fromfile(W+"/g_rl10.g","<i2").reshape(nz,nx)/100.; raw=zlib.decompress(base64.b64decode(open(R+"/data/geo_ground.txt").read().strip())); WL=np.frombuffer(raw,np.int16,N,N*5).reshape(nz,nx); RD=np.frombuffer(raw,np.uint8,N,N*3).reshape(nz,nx)
L=np.load(W+"/pudL.npy"); n=L.max(); y=WL[:-1,:-1]/100.; c=np.stack([G[:-1,:-1],G[:-1,1:],G[1:,:-1],G[1:,1:]])
dp=y-c.min(0); dm=y-c.mean(0); k=L>0; mx=np.zeros(n+1); np.maximum.at(mx,L[k],dp[k]); md=np.zeros(n+1); np.maximum.at(md,L[k],dm[k]); sz=np.bincount(L[k],minlength=n+1)
print("最も深い所の分布",np.percentile(mx[1:],[1,5,10,25,50,75,95]).round(2)); 
for a in(0,.3,.6,1.0,1.3,3): print(a,int(((mx>=a)).sum()-1 if a==0 else (mx[1:]>=a).sum()),end=" | ")
print(); 
i=int((1690+4048)/4); jj=int((2795+4692)/4)
print("水位",(WL[jj-12:jj+14,i-14:i+16]/100).round(1).tolist()[0][:3]); np.set_printoptions(linewidth=250)
print(np.where(WL[jj-14:jj+14,i-14:i+16]==-32768,0,WL[jj-14:jj+14,i-14:i+16])); print((G[jj-14:jj+14,i-14:i+16]*100).astype(int))
