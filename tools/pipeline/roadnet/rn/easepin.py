"""ease.py の結果を調べる: 踏切・路面電車・立体交差に当たる所。python3 easepin.py ND EASE.npz"""
import sys,json,numpy as np; ND,F=sys.argv[1:3]; z=np.load(F); P,D=z['P'],z['D']; B=json.load(open(ND+"/bridges.json")); R=np.array(B['lcrail']).reshape(-1,3); m=np.abs(D)>.03; Q=P[m];q=D[m]
bad=np.zeros(len(Q),bool)
for r in R:
    k=np.nonzero((np.abs(Q[:,0]-r[0])<8)&(np.abs(Q[:,2]-r[1])<8)&(np.abs(Q[:,1]-r[2])<1.5))[0]; bad[k]=True
print("動く点",len(Q),"踏切の 8m 以内",int(bad.sum()),[tuple(Q[bad][i].round().astype(int)) for i in range(0,int(bad.sum()),max(1,int(bad.sum())//12))])
# 上下の間: 同じ場所の別の段（2.0〜7m）
C=2.; g=np.floor(P[:,0]/C).astype(np.int64)*100003+np.floor(P[:,2]/C).astype(np.int64); o=np.argsort(g,kind='stable'); gs=g[o]; N=P[:,1]+D; w=[]
for dx in(-1,0,1):
  for dz in(-1,0,1):
    k=g[m]+dx*100003+dz; lo=np.searchsorted(gs,k);hi=np.searchsorted(gs,k,'right'); im=np.nonzero(m)[0]
    for j in range(int((hi-lo).max())):
        a=np.nonzero(lo+j<hi)[0]; i=im[a]; b=o[lo[a]+j]; d0=np.abs(P[i,1]-P[b,1]); d1=np.abs(N[i]-N[b]); h=np.hypot(P[i,0]-P[b,0],P[i,2]-P[b,2]); q=(h<2.5)&(d0>1.8)&(d0<8)&(d1<d0-.05)&(d1<5); w+=list(zip(P[i[q],0].round(),P[i[q],2].round(),d0[q].round(2),d1[q].round(2)))
G=[]
for x in sorted(w,key=lambda x:x[3]):
    if all(np.hypot(x[0]-g[0],x[1]-g[1])>25 for g in G): G.append(x)
print("上下の間がせまくなる所",len(G),[tuple(map(float,g)) for g in G[:40]])
