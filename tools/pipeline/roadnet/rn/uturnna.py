"""交差点の中でぐるりと回って、来た向きへ戻る線（となりの口との間が 9m 未満）と、自分の車線へ戻る線を、街の車だけ通さない（ほかに出口がある時）: python3 uturnna.py DATA [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; n=len(L); out={}; ban=[]
for i,c in enumerate(C):
    if not c.get("na") and not L[c["a"]].get("na") and not L[c["b"]].get("na"): out.setdefault(c["a"],[]).append(i)
def hd(p,e):
    p=p[:,[0,2]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; q=lambda s:np.array([np.interp(s,d,p[:,0]),np.interp(s,d,p[:,1])]); v=q(min(1.5,d[-1]))-q(0) if e==0 else q(d[-1])-q(max(0,d[-1]-1.5)); return v/(np.hypot(*v)+1e-9),d[-1]
for a,I in out.items():
    r=[]
    for i in I:
        c=C[i]; h0,l=hd(c["p"],0); h1,_=hd(c["p"],1); v=(c["p"][-1]-c["p"][0])[[0,2]]; lat=abs(v[0]*h0[1]-v[1]*h0[0]); t=float(h0@h1)
        if a==c["b"] or t<-.9 and lat<9 and l>17 or t<-.8 and lat<3: r.append(i)
    if len(r)<len(I): ban+=r
print(len(ban),[i+n for i in ban])
if len(sys.argv)>2:
    J=json.load(open(D+"/traffic.json"))
    for i in ban: J["conns"][i]["na"]=1
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
