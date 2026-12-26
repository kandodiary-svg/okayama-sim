"""書き出した traffic.json の x・na だけを計算し直す: python3 repx.py nd"""
import sys,json,pickle; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]
from net9 import *
from xc import xpairs,near
from bsw import sweep
import ln
LOW=[]
def lowc(T,rk):
    from xc import cross; out=set()
    for (i,j),(dy,x,z) in cross(T["lanes"],T["conns"]).items():
        n=len(T["lanes"]); lo=i if dy<0 else j
        if 1.1<=abs(dy)<2.0:
            for q in ([lo] if lo<n else [T["conns"][lo-n]["a"]]): out.add(q)
    print("低い所をくぐる車線",len(out)); return sorted(out)
from collections import defaultdict
D=sys.argv[1]; G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,Cn=J["lanes"],J["conns"]; al=noai(G); assert len(L)==len(G.L)
for i,l in enumerate(L):
    l.pop("na",None)
    if G.L[i]["d"] not in al: l["na"]=1
for c in Cn: c.pop("na",None)
for i,l in enumerate(T["lanes"]):
    l.pop("na",None)
    if "na" in L[i]: l["na"]=1
X,xna,xl,xs=xpairs(T["lanes"],T["conns"],lambda i:G.E[G.L[i]["d"]>>1]["rank"]); print(xs)
n0=len(L); LOW[:]=lowc(T,lambda i:G.E[G.L[i]["d"]>>1]["rank"])
for i in xl: L[i]["na"]=1
for j in xna: Cn[j]["na"]=1
for c,g in zip(Cn,G.Cn):
    if g.get("lvcut"): c["na"]=1      # 段がつながらない所（fin7）
# ぐるりと回りこむ線（向きの変わりの合計が 195°以上）: ほかに行き先のある時は AI の車を通さない
def turn_(p):
    p=np.asarray(p,float)[:,[0,2]]; t=np.diff(p,axis=0); t=t[np.hypot(*t.T)>1e-6]; an=np.arctan2(t[:,1],t[:,0]); return np.degrees(abs((np.diff(an)+np.pi)%(2*np.pi)-np.pi).sum()) if len(an)>1 else 0
oa=defaultdict(list); nw=0
for j,c in enumerate(Cn): oa[c["a"]].append(j)
for j in sorted(range(len(Cn)),key=lambda j:-turn_(T["conns"][j]["p"])):
    c=T["conns"][j]; t=turn_(c["p"])
    if t<195: break
    if c["k"]=="u" or "na" in Cn[j] or not any(q!=j and "na" not in Cn[q] for q in oa[c["a"]]): continue
    Cn[j]["na"]=1; nw+=1
print("回りこむ線",nw)
# 直進もする車線には右折矢印を付けない（矢印の間に直進の車が出てしまう）
ko=defaultdict(set)
for c in Cn: ko[c["a"]].add((c["k"],c["b"]))
na_=0
for i,l in enumerate(L):
    if l.get("sig") and "ar" in l["sig"] and any(k in "sl" and not (ko[b] and all(q in "ru" for q,_ in ko[b])) for k,b in ko[i]): l["sig"].pop("ar"); na_+=1   # 右折だけが進める矢印（a2）は post.py で付ける
print("直進もする車線の矢印",na_)
# 入口でも出口でもない車線の中を通る合流の線: その車線の車を見て待つ（同じ車線から分かれる先は除く）
ex=defaultdict(set)
for c in T["conns"]: ex[c["a"]].add(c["b"])
from xc import anti
big_=lambda i:L[i]["c"] in "tps"
X+=[p for p in anti(T["lanes"],[c if big_(c["a"]) and big_(c["b"]) else dict(c,k="u") for c in T["conns"]]) if big_(p[1])]
S0={tuple(x) for x in X}; N=[p for p in near(T["lanes"],T["conns"]) if p[1] not in ex[T["conns"][p[0]-len(L)]["a"]] and tuple(p) not in S0 and (p[1],p[0]) not in S0]; X+=N; print("車線の中を通る合流",len(N))
# bs: 大型の車が曲がると、となりで待つ車に当たる線。住宅の道どうしは、もともと大型の車を入れないので省く
for c in Cn: c.pop("bs",None)
rr=lambda c:L[c["a"]]["c"]=="r" or L[c["b"]]["c"]=="r"; B=sweep(T["lanes"],[c if not rr(c) else dict(c,k="u") for c in T["conns"]])
for k in B: Cn[k]["bs"]=1
print("大型が曲がれない線",len(B))
# 低すぎる所（上の道との間が 2m 未満。地面を掘れない所）は、細い道なら AI の車を入れない。そこへしか行けない手前の細い道も同じ
shut={i for i in LOW if L[i]["c"] in "sur"}; oo=defaultdict(set)
for c in Cn: oo[c["a"]].add(c["b"])
for _ in range(6):
    add={a for a,b in oo.items() if a not in shut and L[a]["c"] in "sur" and b and all(q in shut for q in b)}
    if not add: break
    shut|=add
for i in shut: L[i]["na"]=1
print("低くて車を入れない車線",len(LOW),len(shut))
for i in LOW: L[i]["nw"]=1      # 上の道との間が 1.9m しか無い所をくぐる車線（背の高い車は通れない）
J["x"]=X; json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("na",sum("na" in l for l in L),sum("na" in c for c in Cn),"x",len(X))
