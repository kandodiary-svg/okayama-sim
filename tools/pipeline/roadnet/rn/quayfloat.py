"""護岸・途切れた歩道の板（quay.json の p）が、すぐ下の路面・歩道から 20cm〜1m 浮く所を数え、面の 13cm 上（縁石の高さ）まで下げる: python3 quayfloat.py ND SHOWN.npz [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl/rn"]; import rawroad
ND,S=sys.argv[1:3]; Q=json.load(open(ND+"/quay.json")); z=np.load(S); V=z["v"].reshape(-1,3,3); m=z["m"]; R=rawroad.Lv(V[m==0]); W=rawroad.Lv(V[m==1]); n=k=0; ex=[]
for l in Q["p"]:
    a=np.array(l,float).reshape(-1,5); ch=False
    for r in a:
        d=[]
        for t in(.15,.5,.85):
            x,zz=(r[0]*(1-t)+r[2]*t)/100,(r[1]*(1-t)+r[3]*t)/100; h=R.at(x,zz); h=h[(h<r[4]/100+.05)&(h>r[4]/100-1)]; w=W.at(x,zz); w=w[np.abs(w-r[4]/100)<1]
            d.append((r[4]/100-h.max() if len(h) else np.nan, bool(len(w))))
        g=np.array([q[0] for q in d]); n+=1
        if np.isfinite(g).sum()>=2 and np.nanmin(g)>.2:
            k+=1; ex.append((round(r[0]/100),round(r[1]/100),round(float(np.nanmin(g)),2))); r[4]=round(r[4]-(np.nanmin(g)-.13)*100); ch=True
    if ch: l[:]=[int(round(v)) for v in a.ravel()]
print("板の点",n,"浮く点",k,ex[::max(1,len(ex)//14)])
if "fix" in sys.argv: json.dump(Q,open(ND+"/quay.json","w"),ensure_ascii=False,separators=(",",":"))
