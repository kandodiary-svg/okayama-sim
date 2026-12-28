"""まとめて決めた高さ（area.json の line）を、橋の床版の点 p へも入れる: python3 areadeck.py ND area.json 10,42 [幅 r]"""
import sys,json,numpy as np; ND,A,L=sys.argv[1:4]; J=json.load(open(ND+"/bridges.json"))
for t in json.load(open(A)):
    l=np.array(t["line"],float); v=np.diff(l[:,:2],axis=0)
    for i in map(int,L.split(",")):
        b=J["b"][i]; p=np.array(b["p"],float).reshape(-1,3); n=0
        for k in range(len(p)):
            f=((p[k,[0,2]]-l[:-1,:2])*v).sum(1)/(v*v).sum(1); g=np.clip(f,0,1); d=np.hypot(*(p[k,[0,2]]-l[:-1,:2]-g[:,None]*v).T); m=int(d.argmin())
            if d[m]<16 and not(m==0 and f[m]<0) and not(m==len(v)-1 and f[m]>1): p[k,1]=l[m,2]+g[m]*(l[m+1,2]-l[m,2]); n+=1
        b["p"]=[round(float(q),3) for q in p.ravel()]; print(i,n)
json.dump(J,open(ND+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
