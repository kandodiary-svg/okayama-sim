"""県庁通りの 2 つのスクランブル交差点の縞を描き直す: 4 辺は歩道の上に出る所をやめ、斜めの 2 本は合わせて 1 つの形（X）として、県庁通りの向きの縞だけで描く（2 本の縞が網目に重ならない）: python3 scramble2.py SHOWN.npz MARKADD.json 出力.json"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl/rn"]; import rawroad
SH,MA,OUT=sys.argv[1:4]; K=json.load(open(MA)); W=dict((i,np.array(p)) for i,p in json.load(open("/home/claude/okayama-sim/tools/pipeline/scramble_osm.json"))); z=np.load(SH); V=z["v"]; M=z["m"]; SW,PI,XW=.45,.9,4.
SC=[((916.44,349.54),(1280525544,1280525545,1280525547,1280525549),(1280525550,1280525551)),((699.5,340.87),(1316558212,1316558213,1316558215,1316558216),(1316558210,1316558211))]
def band(p,w):   # 端から端の帯（線の両端は 1m 伸ばす）
    a,b=p[0],p[-1]; u=(b-a)/np.hypot(*(b-a)); n=np.array([-u[1],u[0]])*w/2; a=a-u; b=b+u; return np.array([a+n,b+n,b-n,a-n])
def iv(P,c,u):   # 線 c+u*t が凸多角形 P に入る区間
    lo,hi=-1e9,1e9; ce=P.mean(0)
    for i in range(len(P)):
        a,b=P[i],P[(i+1)%len(P)]; n=np.array([-(b-a)[1],(b-a)[0]]); n=n if n@(ce-a)>0 else -n; f=n@(c-a); g=n@u
        if abs(g)<1e-9:
            if f<0: return None
        elif g>0: lo=max(lo,-f/g)
        else: hi=min(hi,-f/g)
    return (lo,hi) if hi-lo>.05 else None
def hull(p):
    p=sorted(map(tuple,p)); 
    def h(q):
        r=[]
        for x in q:
            while len(r)>1 and (r[-1][0]-r[-2][0])*(x[1]-r[-2][1])-(r[-1][1]-r[-2][1])*(x[0]-r[-2][0])<=0: r.pop()
            r.append(x)
        return r[:-1]
    return np.array(h(p)+h(p[::-1]))
def shrink(P,d):
    c=P.mean(0); L=[]
    for i in range(len(P)):
        a,b=P[i],P[(i+1)%len(P)]; n=np.array([-(b-a)[1],(b-a)[0]]); n/=np.hypot(*n); n=n if n@(c-a)>0 else -n; L.append((a+n*d,b-a))
    o=[]
    for i in range(len(L)):
        (a,u),(b,v)=L[i-1],L[i]; dt=u[0]*v[1]-u[1]*v[0]; t=((b-a)[0]*v[1]-(b-a)[1]*v[0])/dt; o.append(a+u*t)
    return np.array(o)
for j,(c,side,dia) in zip(K["j"],SC):
    c=np.array(c); C=V.mean(1); near=(np.hypot(C[:,0]-c[0],C[:,2]-c[1])<40); RR=rawroad.Lv(V[near&(M==0)]); RW=rawroad.Lv(V[near&(M==1)]); h=RR.at(*c); y0=float(h[np.argmin(abs(h-4))]) if len(h) else 4.
    def hy(x,z_): 
        r=[q for q in RR.at(x,z_) if abs(q-y0)<.6]; return max(r) if r else None
    def walk(x,z_):
        w=[q for q in RW.at(x,z_) if abs(q-y0)<.8]; r=hy(x,z_); return bool(w) and (r is None or max(w)>r+.03)
    out=[]; cut=0
    def put(a,b,d,e):   # a-b, d-e: 縞の両側の線（長手の向き）。1m ごとに分ける。歩道の上は描かない

        L=max(np.hypot(*(b-a)),np.hypot(*(e-d))); m=max(1,int(round(L))); k=0; loc=[]
        for q in range(m):
            p=[a+(b-a)*q/m,a+(b-a)*(q+1)/m,d+(e-d)*(q+1)/m,d+(e-d)*q/m]; f=[p[0]*(1-s)*(1-t)+p[1]*s*(1-t)+p[2]*s*t+p[3]*(1-s)*t for s in(.05,.35,.65,.95) for t in(.1,.9)]
            if sum(walk(*x) for x in f)>0 or sum(hy(*x) is None for x in f)>2: k+=1; continue
            r=[]
            for x in p:
                y=[v for w in((0,0),(.25,0),(-.25,0),(0,.25),(0,-.25)) for v in [hy(x[0]+w[0],x[1]+w[1])] if v is not None]; r.append([round(float(x[0]),3),round(float(x[1]),3),round(max(y)+.03 if y else y0+.035,3)])
            loc.append(r)
        if len(loc)<m*.7: return m      # 短い切れ端は描かない
        out.extend(loc); return k
    P=[W[i] for i in side]; ax=[p for p in P if abs(p[-1]-p[0])[0]>abs(p[-1]-p[0])[1]]; u=sum((q[-1]-q[0])*np.sign((q[-1]-q[0])[0]) for q in ax); u/=np.hypot(*u); v=np.array([-u[1],u[0]])
    for p in P:      # 辺: 歩く向き w に縞を並べる
        w=(p[-1]-p[0]); L=np.hypot(*w); w=w/L; q=np.array([-w[1],w[0]]); n=int((L+SW)//PI); s0=(L-(n*PI-SW))/2
        for k in range(n): a=p[0]+w*(s0+k*PI); b=a+w*SW; cut+=put(a-q*XW/2,a+q*XW/2,b-q*XW/2,b+q*XW/2)
    H=shrink(hull(np.vstack([p[[0,-1]] for p in P])),XW/2+.3); D=[band(W[i],XW-.6) for i in dia]; ne=len(out)
    for k in range(-14,15):
        E=[]
        for o in(-SW/2,SW/2):
            q=c+v*(k*PI+o); ih=iv(H,q,u); I=[iv(d,q,u) for d in D]; I=[(max(i[0],ih[0]),min(i[1],ih[1])) for i in I if i and ih]; I=sorted(i for i in I if i[1]-i[0]>.1); r=[]
            for i in I:
                if r and i[0]<r[-1][1]+.35: r[-1]=(r[-1][0],max(i[1],r[-1][1]))
                else: r.append(i)
            E.append((q,r))
        if len(E[0][1])!=len(E[1][1]):      # 片側だけ 2 つに分かれる: つながった方に合わせる
            m=min(E,key=lambda e:len(e[1]))[1]; E=[(E[0][0],m),(E[1][0],m)]
        for a,b in zip(E[0][1],E[1][1]):
            if min(a[1]-a[0],b[1]-b[0])<.5: continue
            cut+=put(E[0][0]+u*a[0],E[0][0]+u*a[1],E[1][0]+u*b[0],E[1][0]+u*b[1])
    print(j["c"],"縞の小片",len(out),"うち斜め",len(out)-ne,"歩道に乗るのでやめた",cut); j["s"]=out
json.dump(K,open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
