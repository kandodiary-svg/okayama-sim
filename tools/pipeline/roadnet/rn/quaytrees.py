"""護岸の斜面（data/quay.json）の上に立つ木の高さを、斜面に合わせる: python3 quaytrees.py REPO/data [fix]"""
import sys,json,collections,numpy as np
R=sys.argv[1]; q=json.load(open(R+'/quay.json')); A=np.vstack([np.array(l).reshape(-1,6)/100 for l in q['l']]); G=collections.defaultdict(list); [G[(int(x//8),int(z//8))].append(i) for i,(x,z) in enumerate(A[:,[0,2]])]; J=json.load(open(R+'/trees.json')); n=0
for tk,l in J['tiles'].items():
    for t in l:
        x,z=t[0]/10,t[1]/10; I=[i for a in(-1,0,1) for b in(-1,0,1) for i in G.get((int(x//8)+a,int(z//8)+b),())]
        if not I: continue
        d=A[I]; dx=x-d[:,0];dz=z-d[:,2]; o=dx*d[:,3]+dz*d[:,4]; m=(np.abs(dx*d[:,4]-dz*d[:,3])<1.2)&(o>.2)&(o<5.5)
        if not m.any(): continue
        j=np.nonzero(m)[0][0]; y=d[j,1]-.05+(d[j,5]-.6-d[j,1])*max(0,o[j]-.4)/4.8
        if y<d[j,5]-.1: y=d[j,5]-.3
        t[2]=int(round(y*100)); n+=1
print("斜面の上の木",n)
if "fix" in sys.argv: json.dump(J,open(R+'/trees.json','w'),ensure_ascii=False,separators=(",",":"))
