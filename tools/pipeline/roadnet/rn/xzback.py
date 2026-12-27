"""marksio の書き込みをくり返すと白線の横の位置が数 mm ずつずれるので、元の版（OLD）の位置へ正確に戻す（高さは今のまま）: python3 xzback.py OLD DATA"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
from collections import defaultdict
O=marksio.load(sys.argv[1]).astype(np.float64); B=marksio.load(sys.argv[2]).astype(np.float64); G=defaultdict(list); m=O.mean(1)
for i,(x,z) in enumerate(m[:,[0,2]].tolist()): G[int(x*2),int(z*2)].append(i)
n=0; mb=B.mean(1); mx=0
for j,(x,y,z) in enumerate(mb.tolist()):
    c=[i for p in(-1,0,1) for q in(-1,0,1) for i in G.get((int(x*2)+p,int(z*2)+q),()) if abs(m[i,0]-x)<.045 and abs(m[i,2]-z)<.045 and abs(m[i,1]-y)<2]
    b=None
    for i in c:
        d=np.abs(O[i][:,[0,2]]-B[j][:,[0,2]]).max()
        if d<.045 and (b is None or d<b[0]): b=(d,i)
    if b and b[0]>.0005: B[j][:,[0,2]]=O[b[1]][:,[0,2]]; n+=1; mx=max(mx,b[0])
print("位置を戻した",n,"最大",round(mx,3)); marksio.save(sys.argv[2],B)
