"""大通りの車線の向きと、道の線（OSM）の向きの差。まっすぐな道で車線が横へふくらむ所を探す"""
from net6 import *
def run_(G,out=None):
    R=[]; tot=0
    for l in G.L:
        d=l["d"]; e=G.E[d>>1]
        if e["rank"]<2 or e["link"] or l["id"]<0: continue
        q=np.asarray(e["xy"],float); q=q if not d&1 else q[::-1]
        if arc(q)[-1]<12: continue
        p,s=resample(l["p"],1.0)
        if len(p)<8: continue
        o,_=resample(q,1.0); k=np.ones(21)/21; m=min(10,len(o)-1)
        o=np.stack([np.convolve(np.pad(o[:,i],10,mode="reflect",reflect_type="odd") if len(o)>10 else np.pad(o[:,i],10,mode="edge"),k,"valid") for i in(0,1)],1) if len(o)>22 else o
        to=tang(o); tp=tang(p); j=np.argmin(np.hypot(p[:,None,0]-o[None,:,0],p[:,None,1]-o[None,:,1]),1); a=np.degrees(np.arctan2(tp[:,0]*to[j,1]-tp[:,1]*to[j,0],(tp*to[j]).sum(1))); tot+=len(p)
        b=np.abs(a)>5; i=0
        while i<len(b):
            if b[i]:
                f=i
                while f+1<len(b) and b[f+1]: f+=1
                if f-i>=5: off=float(np.radians(a[i:f+1]).sum()); R.append((round(abs(off),1),l["d"],l["k"],p[(i+f)//2].round(0).tolist(),e["rank"],round(e["L"])))
                i=f
            i+=1
    R.sort(reverse=True); return R,tot
if __name__=="__main__":
    G=pickle.load(open(sys.argv[1] if len(sys.argv)>1 else "/home/claude/tl/g6.pkl","rb")); R,t=run_(G); print("km",t/1000,"runs",len(R),"横ずれ1m以上",sum(r[0]>=1 for r in R),"2m以上",sum(r[0]>=2 for r in R)); S=[]
    for r in R:
        if all(np.hypot(r[3][0]-q[0],r[3][1]-q[1])>40 for q in S): S.append(r[3]); print(r) if len(S)<60 else 0
    print("places",len(S)); json.dump(S,open("/tmp/wave.json","w"))
