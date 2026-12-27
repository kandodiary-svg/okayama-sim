"""大通りで、舗装の幅に対して車線が片側へ寄っている所を数える: python3 sideroom.py DATA SHOWN.npz GROUND [最小の差 m=2]  → /tmp/w/sr/list.json"""
import sys,os,json,subprocess,collections,numpy as np; A=sys.argv; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H+"/..",H]; import ln
D,N,G=A[1:4]; TH=float(A[4]) if len(A)>4 else 2.; W="/tmp/w/sr"; os.makedirs(W,exist_ok=True); T=ln.load(D); L=T["lanes"]
z=np.load(N); V=z["v"]; K=z["k"]; M=z["m"]; u=(M<=3)&(K!=3); np.c_[V[u].reshape(-1,9),np.where((M[u]==1)|(M[u]==2),1,0)].astype("f4").tofile(W+"/t.bin")
S=[]; I=[]
for i,q in enumerate(L):
    if q.get("na") or q["c"] not in "tps": continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(1,s[-1],2.)
    if len(t)<2: continue
    a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.stack([np.interp(t+.5,s,p[:,k])-np.interp(t-.5,s,p[:,k]) for k in(0,2)],1); v/=np.hypot(*v.T)[:,None]+1e-9
    S.append(np.c_[a[:,0],a[:,2],a[:,1],-v[:,1],v[:,0]]); I.append(np.c_[np.full(len(t),i),t])
S=np.vstack(S); I=np.vstack(I); R=S.copy(); R[:,3:]*=-1; np.vstack([S,R]).astype("f4").tofile(W+"/s.bin"); J=json.load(open(G+".json")); subprocess.run(["gcc","-O3","-w","-o",W+"/sr",H+"/sideroom.c","-lm"],check=True)
subprocess.run([W+"/sr",W+"/t.bin",W+"/s.bin",G+".i16",str(J["nx"]),str(J["nz"]),str(J["x0"]),str(J["z0"]),str(J["step"]),W+"/o.bin"],check=True,capture_output=True)
o=np.fromfile(W+"/o.bin","f4").reshape(-1,3); n=len(S); r,l=o[:n],o[n:]   # r: 進む向きの右 l: 左
g=collections.defaultdict(list)
for k in range(n): g[int(S[k,0]//8),int(S[k,1]//8)].append(k)
out=np.full((n,4),np.nan)
for k in range(n):
    if r[k,0]<0 or l[k,0]<0: continue
    a,b=int(S[k,0]//8),int(S[k,1]//8); c=[q for i in(-3,-2,-1,0,1,2,3) for j in(-3,-2,-1,0,1,2,3) for q in g.get((a+i,b+j),())]; c=np.array(c); d=S[c,:2]-S[k,:2]; nn=S[k,3:5]; tt=np.array([nn[1],-nn[0]]); la=d@nn; al=d@tt; pr=S[c,3:5]@nn
    m=(abs(al)<1.2)&(la<r[k,0]+.3)&(la>-l[k,0]-.3)&(abs(S[c,2]-S[k,2])<1.2)&(abs(pr)>.97); la=la[m]; out[k]=(l[k,0]+la.min()-1.5,r[k,0]-la.max()-1.5,len(set(I[c[m],0])),l[k,0]+r[k,0])
B=json.load(open(D+"/bridges.json"))["b"]; bp=collections.defaultdict(list)
for bi,b in enumerate(B):
    for x,y,zz in np.array(b["p"]).reshape(-1,3): bp[int(x//12),int(zz//12)].append((x,zz,y,bi,max(b["wl"]+b["wr"])/100+1))
def onb(k):
    a,b=int(S[k,0]//12),int(S[k,1]//12)
    for i in(-1,0,1):
        for j in(-1,0,1):
            for x,zz,y,bi,w in bp.get((a+i,b+j),()):
                if np.hypot(x-S[k,0],zz-S[k,1])<w and abs(y-S[k,2])<2: return bi
    return -1
bad=np.abs(out[:,0]-out[:,1])>TH; run=[]; k=0
while k<n:
    if not bad[k]: k+=1; continue
    j=k
    while j+1<n and I[j+1,0]==I[k,0] and bad[j+1] and np.sign(out[j+1,0]-out[j+1,1])==np.sign(out[k,0]-out[k,1]): j+=1
    if (j-k)*2>=30: mm=(k+j)//2; run.append(dict(lane=int(I[k,0]),s0=float(I[k,1]),s1=float(I[j,1]),x=round(float(S[mm,0])),z=round(float(S[mm,1])),left=round(float(np.median(out[k:j+1,0])),1),right=round(float(np.median(out[k:j+1,1])),1),n=int(np.median(out[k:j+1,2])),w=round(float(np.median(out[k:j+1,3])),1),br=onb(mm),name=T["names"][L[int(I[k,0])]["nm"]] if L[int(I[k,0])]["nm"]>=0 else ""))
    k=j+1
json.dump(run,open(W+"/list.json","w"),ensure_ascii=False); km=lambda q:round(sum(r["s1"]-r["s0"] for r in q)/1000,1)
print("大通りの車線 km",round(n*2/1000,1),"調べられた",round(float((~np.isnan(out[:,0])).sum())*2/1000,1)); print("片寄り",len(run),"本",km(run),"km / 橋の上",len([r for r in run if r["br"]>=0]),"本",km([r for r in run if r["br"]>=0]),"km")
print("差の大きさ km",{t:km([r for r in run if abs(r["left"]-r["right"])>t]) for t in(2,3,4,6)})
for r in sorted([r for r in run if r["br"]>=0],key=lambda r:-(r["s1"]-r["s0"])*abs(r["left"]-r["right"]))[:30]: print(r)
