"""2 つの交差点の間の短い車線で、両方の向きの右折が互いの列をふさぎ合う所を探す: python3 pocket.py ND"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
T=ln.load(sys.argv[1]); L=T["lanes"];C=T["conns"]; n=len(L); out={}
for j,c in enumerate(C): out.setdefault(c["a"],[]).append(j)
ln_=lambda p:float(np.hypot(*np.diff(p[:,[0,2]],axis=0).T).sum()); S=[i for i,l in enumerate(L) if not l.get("na") and 4<ln_(l["p"])<34]
M=np.array([(L[i]["p"][0]+L[i]["p"][-1])/2 for i in S]); D=np.array([(L[i]["p"][-1]-L[i]["p"][0])[[0,2]]/(np.hypot(*(L[i]["p"][-1]-L[i]["p"][0])[[0,2]])+1e-9) for i in S]); R=[]
rt=lambda i:[j for j in out.get(i,[]) if C[j]["k"]=="r" and not C[j].get("na") and not L[C[j]["b"]].get("na")]; other=lambda i:[j for j in out.get(i,[]) if C[j]["k"]!="r" and not C[j].get("na")]
g={}
for q,m in enumerate(M): g.setdefault((int(m[0]//20),int(m[2]//20)),[]).append(q)
for q,i in enumerate(S):
    ri=rt(i)
    if not ri or not other(i): continue
    for a in(-1,0,1):
        for b in(-1,0,1):
            for r in g.get((int(M[q][0]//20)+a,int(M[q][2]//20)+b),[]):
                k=S[r]
                if k<=i or D[q]@D[r]>-.9: continue
                v=(M[r]-M[q])[[0,2]]; al=abs(v@D[q]); la=abs(v[0]*D[q][1]-v[1]*D[q][0])
                if al>12 or not 1<la<9 or abs(M[r][1]-M[q][1])>1.5: continue
                rk=rt(k)
                if rk and other(k): 
                    R.append((L[i]["c"]+L[k]["c"],i,k,round(float(M[q][0])),round(float(M[q][2])),round(ln_(L[i]["p"])),round(ln_(L[k]["p"])),L[i].get("n"),L[k].get("n"),bool(L[i].get("sig")),bool(L[k].get("sig")),[(j+n,L[C[j]["b"]]["c"]) for j in ri],[(j+n,L[C[j]["b"]]["c"]) for j in rk]))
import collections; print(len(R),collections.Counter(r[0] for r in R)); [print(r) for r in R if r[0][0] in "tps" and r[0][1] in "tps"]
