from net5 import *
G=pickle.load(open("/home/claude/tl/g4.pkl","rb"))
def nm(d): return (d,G.nfrom(d),G.nto(d),G.cl[G.nfrom(d)],G.cl[G.nto(d)],round(G.E[d>>1]["L"]),G.E[d>>1]["rank"],G.E[d>>1]["int"],G.E[d>>1]["link"])
outd=defaultdict(list)
for d in G.MV:
    if not G.E[d>>1]["int"]: outd[G.cl[G.nfrom(d)]].append(d)
for d in G.MV:
    if 12542979025==G.nfrom(d) or (G.nto(d)==4637007329):
        print("D",nm(d)); 
        for o,th,p in G.MV[d]: print("   →",nm(o),round(th),G.cl[G.nto(o)] in G.sigK)
        for q in outd[G.cl[G.nfrom(d)]]: print("   他",nm(q),[(nm(t)[0],nm(t)[4],round(h)) for t,h,_ in G.MV.get(q,[])])
