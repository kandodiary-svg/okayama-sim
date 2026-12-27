"""前の版と比べて、交差点の中で新しく交わる（1.9m 未満まで近づく）線の組と、交わらなくなった組を数える: python3 newrival.py 前 今 [x,z 半径]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
from collections import defaultdict,Counter
A,B=ln.load(sys.argv[1]),ln.load(sys.argv[2]); L,C=B["lanes"],B["conns"]; n=len(L); N=defaultdict(list); [N[c["node"]].append(i) for i,c in enumerate(C) if not c.get("na")]
def rs(p,st=.8): s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; m=max(4,int(s[-1]/st)+2); t=np.linspace(0,s[-1],m); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
ch=lambda i:len(A["conns"][i]["p"])!=len(C[i]["p"]) or np.abs(A["conns"][i]["p"]-C[i]["p"]).max()>.05
def md(p,q):
    d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,2]-q[None,:,2]); d=np.where(np.abs(p[:,None,1]-q[None,:,1])<2,d,99); return d.min()
W=1.9; new=[];gone=[]; big=lambda i:L[C[i]["a"]]["c"] in "tps" or L[C[i]["b"]]["c"] in "tps"
for nd,I in N.items():
    c=[i for i in I if ch(i)]
    if not c: continue
    qa={i:rs(A["conns"][i]["p"]) for i in I}; qb={i:rs(C[i]["p"]) for i in I}; cs=set(c)
    for x,i in enumerate(I):
        for j in I[x+1:]:
            if i not in cs and j not in cs or C[i]["a"]==C[j]["a"] or C[i]["b"]==C[j]["b"]: continue
            a,b=md(qa[i],qa[j]),md(qb[i],qb[j])
            if a>=W and b<W: new.append((round(float(a-b),2),round(float(a),2),round(float(b),2),i,j,C[i]["k"]+C[j]["k"],big(i) and big(j),nd))
            if a<W and b>=W: gone.append((i,j))
print("新しく交わる組",len(new),"大通りどうし",sum(x[6] for x in new),"0.3m 以上近づいた",sum(x[0]>.3 for x in new),"交わらなくなった組",len(gone),Counter("".join(sorted(x[5])) for x in new))
json.dump(new,open("/tmp/w/newrival.json","w"))
if len(sys.argv)>3:
    x0,z0=map(float,sys.argv[3].split(",")); R=float(sys.argv[4])
    for x in new:
        p=C[x[3]]["p"][0]
        if np.hypot(p[0]-x0,p[2]-z0)<R: print(x,[(C[k]["a"],C[k]["b"],k+n) for k in x[3:5]])
