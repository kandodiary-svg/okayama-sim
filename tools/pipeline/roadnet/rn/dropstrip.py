"""書き出し直した形で、足した帯が路面より上に出た所の帯を外す（橋の近くでは、読み込む時に帯が持ち上がる）: python3 dropstrip.py DATA OLD_roadfix.json 点の一覧.json"""
import sys,json,numpy as np
D,O,P=sys.argv[1:4]; F=json.load(open(D+"/roadfix.json")); old={f:{tuple(a) for a in x} for f,x in json.load(open(O))["files"].items()}; P=json.load(open(P)); n=0
for f,x in F["files"].items():
    k=[]
    for a in x:
        if tuple(a) in old.get(f,()): k.append(a); continue
        q=np.array(a,float).reshape(-1,3); bad=False
        for p in P:
            for u,v in zip(q[:-1],q[1:]):
                w=v[[0,2]]-u[[0,2]]; t=np.clip(((p[0]-u[0])*w[0]+(p[2]-u[2])*w[1])/max(w@w,1e-9),0,1)
                if np.hypot(p[0]-u[0]-w[0]*t,p[2]-u[2]-w[1]*t)<2.2 and abs(u[1]-p[1])<2: bad=True
        n+=bad
        if not bad: k.append(a)
    F["files"][f]=k
json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("外した帯",n)
