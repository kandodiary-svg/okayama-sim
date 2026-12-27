from net6 import *
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); n0=n1=0; ch=0
bad=[c for c in G.Cn if "din" in c]
import collections
ds=collections.defaultdict(list)
for c in bad: ds[c["din"]].append(c)
st=[]
for d in [d for d in ds if len(G.members[G.cl[G.nto(d)]])>1][:3000]:
    for c in ds[d]:
        f=offroad(c["p"])*arc(c["p"])[-1]
        if f>4:
            a,b=G.L[c["a"]],G.L[c["b"]]; q=via(G,d,c["dout"],a["p"][-1],headE(a["p"]),b["p"][0],headS(b["p"])); st.append((f,None if q is None else offroad(q)*arc(q)[-1],None if q is None else minR(q)))
print(len(st),sum(q[1] is None for q in st),"改善",sum(q[1] is not None and q[1]+2<q[0] for q in st)); x=[q for q in st if q[1] is not None and q[1]+2<q[0]]; print(np.mean([q[0] for q in x]),np.mean([q[1] for q in x]),np.percentile([q[2] for q in x],[5,25,50])); print(st[:12])
