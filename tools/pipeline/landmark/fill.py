# 閉じていない壁の輪を、足りない壁でふさぐ。 python3 fill.py in.json out.json [絵を出す id…]
import json,sys,math
SKIP={'b139','b303'}
FORCE={'b818'}
src,dst,*show=sys.argv[1:]; S=json.load(open(src)); log=[]
def walls(s): w=s['sh']['w']; return [[v/100 for v in w[j:j+6]] for j in range(0,len(w),6)]
def gaps(W):
    ys=sorted({round(q[4],2) for q in W}|{round(q[5],2) for q in W}); G=[]
    for y0,y1 in zip(ys,ys[1:]):
        if y1-y0<0.05: continue
        y=(y0+y1)/2; d={}
        for q in W:
            if q[4]<y<q[5]:
                for p,g in (((q[0],q[1]),1),((q[2],q[3]),-1)): d[p]=d.get(p,0)+g
        A=[k for k,v in d.items() if v>0 for _ in range(v)]; B=[k for k,v in d.items() if v<0 for _ in range(-v)]
        P=sorted((math.dist(a,b),i,j) for i,a in enumerate(A) for j,b in enumerate(B)); ua=set(); ub=set()
        for l,i,j in P:
            if i in ua or j in ub: continue
            ua.add(i); ub.add(j)
            if l>0.04: G.append([B[j],A[i],y0,y1])
    # 同じ所の上下をつなぐ
    G.sort(key=lambda g:(g[0],g[1],g[2])); R=[]
    for g in G:
        if R and R[-1][0]==g[0] and R[-1][1]==g[1] and abs(R[-1][3]-g[2])<0.06: R[-1][3]=g[3]
        else: R.append(list(g))
    return R
if show:
    from PIL import Image,ImageDraw
    im=Image.new('RGB',(480*min(4,len(show)),480*((len(show)+3)//4)),'white'); d=ImageDraw.Draw(im)
for s in S:
    if not s.get('sh') or s['id'] in SKIP: continue
    W=walls(s); G=[g for g in gaps(W) if math.dist(g[0],g[1])*(g[3]-g[2])>0.25 and g[3]-g[2]>0.4]
    L=[(math.atan2(q[3]-q[1],q[2]-q[0]),math.dist(q[:2],q[2:4])) for q in W]
    def ok(g):
        l=math.dist(g[0],g[1]); h=g[3]-g[2]
        if 0.3<l<4 and g[2]<1.2 and h>5: return True
        a=math.atan2(g[1][1]-g[0][1],g[1][0]-g[0][0])
        al=any(ll>2.5 and abs(math.sin(2*(a-b)))/2<0.075 for b,ll in L)
        return (al or (s['id'] in FORCE and l<13)) and l*h>8 and h>1.5
    G=[g for g in G if ok(g)]
    if s['id'] in show:
        k=show.index(s['id']); X=[q[j] for q in W for j in(0,2)]; Z=[q[j] for q in W for j in(1,3)]; sc=400/max(max(X)-min(X),max(Z)-min(Z)); ox,oz=(k%4)*480+30,(k//4)*480+40
        f=lambda p:(ox+(p[0]-min(X))*sc,oz+(p[1]-min(Z))*sc); d.text((ox,oz-30),s['id'],fill='black')
        for q in W: d.line([f(q[:2]),f(q[2:4])],fill='#88a' if q[4]<1 else '#5b5',width=2)
        for g in G: d.line([f(g[0]),f(g[1])],fill='red' if g[2]<1 else 'orange',width=4); m=f(((g[0][0]+g[1][0])/2,(g[0][1]+g[1][1])/2)); d.text(m,'%.0f-%.0f'%(g[2],g[3]),fill='black')
    if G:
        log.append((s['id'],len(G),round(sum(math.dist(g[0],g[1])*(g[3]-g[2]) for g in G))))
        for g in G: s['sh']['w']+=[round(v*100) for v in (*g[0],*g[1],g[2],g[3])]
if show: im.save('/home/claude/w/fill.png')
json.dump(S,open(dst,'w'),ensure_ascii=False); print(len(log),sorted(log,key=lambda t:-t[2])[:60])
