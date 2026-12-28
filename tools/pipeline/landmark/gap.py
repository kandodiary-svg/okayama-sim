# 壁の輪が閉じているか: 高さごとに、終点と始点が合わない所を長さ×高さで数える
import json,sys,math
S=json.load(open(sys.argv[1])); ids=set(sys.argv[2:]); out=[]
for s in S:
    sh=s.get('sh')
    if not sh or (ids and s['id'] not in ids): continue
    w=sh['w']; W=[[v/100 for v in w[j:j+6]] for j in range(0,len(w),6)]
    ys=sorted({round(q[4],1) for q in W}|{round(q[5],1) for q in W}); tot=0; info=[]
    for y0,y1 in zip(ys,ys[1:]):
        if y1-y0<1.2: continue
        y=(y0+y1)/2; d={}
        for q in W:
            if q[4]<y<q[5]:
                for p,g in (((q[0],q[1]),1),((q[2],q[3]),-1)):
                    k=(round(p[0],1),round(p[1],1)); d[k]=d.get(k,0)+g
        # 近い点どうしを消す
        A=[k for k,v in d.items() if v>0 for _ in range(v)]; B=[k for k,v in d.items() if v<0 for _ in range(-v)]
        P=sorted((math.dist(a,b),i,j) for i,a in enumerate(A) for j,b in enumerate(B)); ua=set(); ub=set()
        for l,i,j in P:
            if i in ua or j in ub: continue
            ua.add(i); ub.add(j)
            if l>0.9: tot+=l*(y1-y0); info.append((round(l,1),y0,y1,A[i],B[j]))
    if tot>6: out.append((round(tot),s['id'],s.get('n') or '',info[:6]))
out.sort(reverse=True)
for o in out: print(*o[:3], '' if not ids and len(out)>60 else o[3])
print(len(out))
