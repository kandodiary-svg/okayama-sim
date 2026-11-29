import json,numpy as np,collections
G=json.load(open('gaps2.json'))
by=collections.defaultdict(list)
for g in G: by[(g[0],g[1])].append(g)
def plaza(x,z): return -210<x<10 and -110<z<160
strips=collections.defaultdict(list); nrun=0; nskip=0; npts=0
for k,S in by.items():
    n=len(S); i=0
    while i<n:
        if S[i][5]!=1: i+=1; continue
        j=i
        while j<n and S[j][5]==1: j+=1
        run=S[i:j]; L=j-i
        b0=S[i-1] if i>0 else None; b1=S[j] if j<n else None
        if L>40 or (b0 is None and b1 is None) or any(plaza(p[2],p[4]) for p in run): nskip+=1; i=j; continue
        o0=(b0[6]-b0[3]) if b0 else None; o1=(b1[6]-b1[3]) if b1 else None
        if o0 is None: o0=o1
        if o1 is None: o1=o0
        pts=([b0] if b0 else [])+run+([b1] if b1 else [])
        m=len(pts); line=[]
        for q,p in enumerate(pts):
            t=q/(m-1) if m>1 else 0
            line.append([round(p[2],2), round(p[3]+o0*(1-t)+o1*t-0.03,2), round(p[4],2)])
        if len(line)<2: i=j; continue
        key="road@%d_%d"%(int(np.floor(line[0][0]/800)),int(np.floor(line[0][2]/800)))
        strips[key].append(sum(line,[])); nrun+=1; npts+=len(line)
        i=j
print('runs',nrun,'skipped',nskip,'pts',npts,'files',len(strips))
json.dump({"note":"v86: 車線が通るのに路面（PLATEAU の道路の面）が欠けている所を埋める帯（車線の中心線 x,y,z の列。幅 3.2m）。tools/work/roadfix/ で作成","hw":1.6,"files":strips},open('../../../data/roadfix.json','w'),separators=(',',':'))
