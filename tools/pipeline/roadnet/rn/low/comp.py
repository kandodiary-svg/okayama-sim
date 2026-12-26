from grid import *
sys.path[:0]=['/tmp/rev4']
from grid2 import pairs
B=json.load(open(DN+'/bridges.json'))
print({k:(type(v).__name__,len(v) if hasattr(v,'__len__') else v) for k,v in B.items()})
BP=[]
def walk(o):
    if isinstance(o,dict):
        for k,v in o.items():
            if k=='p' and isinstance(v,list) and v and not isinstance(v[0],list) and len(v)%3==0: BP.append(np.array(v,float).reshape(-1,3))
            else: walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(B); BQ=np.concatenate([rs(b,2)[0] for b in BP]);print('bridge pts',len(BQ))
gx=np.arange(sg['nx'])
def ter(x,z):
    st=sg['step'];fx=np.clip((x-sg['x0'])/st,0,sg['nx']-1.001);fz=np.clip((z-sg['z0'])/st,0,sg['nz']-1.001);i=fx.astype(int);j=fz.astype(int);a=fx-i;b=fz-j
    return ((gH[j,i]*(1-a)+gH[j,i+1]*a)*(1-b)+(gH[j+1,i]*(1-a)+gH[j+1,i+1]*a)*b)/100
print({k:v for k,v in sg.items()})
RF=json.load(open(DN+'/roadfix.json'));RP=[]
for v in RF['files'].values():
    for q in v: RP.append(np.asarray(q if not isinstance(q[0],list) else sum(q,[]),float).reshape(-1,3))

nm,D='new',DN; z=np.load('/tmp/rev4/new_pts.npz');Q,I,na,big,S=[z[k] for k in('Q','I','na','big','S')];nL=int(z['nL']);T=ln.load(D);L,C=T['lanes'],T['conns']
h,k,u=hk(Q[:,0],Q[:,2]);g=Geo('/tmp/me/new.npz');o,_=g.q(Q,-.6,.6)
bad=((o&15)==0)&(np.abs(Q[:,1]-h)>.6)
ix=np.nonzero(bad)[0]; pr=pairs(Q[ix][:,[0,2]],13.,BQ[:,[0,2]]); ok=np.abs(Q[ix[pr[:,0]],1]-BQ[pr[:,1],1])<.9; bad[np.unique(ix[pr[ok,0]])]=False
# 線ごとの、地面の格子のならした高さ
gm=h.copy(); st=np.r_[0,np.nonzero(np.diff(I))[0]+1,len(I)]
for a,b in zip(st[:-1],st[1:]):
    w=h[a:b]; gm[a:b]=[np.median(w[max(0,i-12):i+13]) for i in range(b-a)]
fl=Q[:,1]-gm>.6
par={}
def F(x):
    while par.setdefault(x,x)!=x: par[x]=par[par[x]]; x=par[x]
    return x
rn=[]; at={}
d=np.diff(np.r_[False,fl,False].astype(int)) if False else None
for a,b in zip(st[:-1],st[1:]):
    f=fl[a:b]; i=0
    while i<b-a:
        if f[i]:
            j=i
            while j+1<b-a and f[j+1]: j+=1
            r=len(rn); rn.append((a+i,a+j+1,int(I[a]),i==0,j==b-a-1)); at.setdefault(int(I[a]),{})
            if i==0: at[int(I[a])]['s']=r
            if j==b-a-1: at[int(I[a])]['e']=r
            i=j+1
        else: i+=1
for ci,c in enumerate(C):
    q=at.get(nL+ci,{}); A=at.get(c['a'],{}).get('e'); B=at.get(c['b'],{}).get('s')
    if 's' in q and A is not None: par[F(q['s'])]=F(A)
    if 'e' in q and B is not None: par[F(q['e'])]=F(B)
from collections import defaultdict
G_=defaultdict(list)
for r in range(len(rn)): G_[F(r)].append(r)
out=[]
for v in G_.values():
    n=sum(rn[r][1]-rn[r][0] for r in v); nb=sum(int(bad[rn[r][0]:rn[r][1]].sum()) for r in v); bg=sum(int((bad&big&~na)[rn[r][0]:rn[r][1]].sum()) for r in v)
    if nb>=4 and bg>=3: out.append((nb,n,bg,len(v),Q[rn[v[0]][0]].round().tolist(),sorted({rn[r][2] for r in v})[:9],v))
out.sort(key=lambda r:-r[2]); print(len(out))
for q in out[:60]: print(q[:6])
import pickle; pickle.dump([(q[:6],[(rn[r][2],rn[r][0]-int(np.searchsorted(I,-1)) if False else rn[r][0],rn[r][1]) for r in q[6]]) for q in out],open('/tmp/comp.pkl','wb')); np.savez('/tmp/comp.npz',gm=gm,h=h,bad=bad,fl=fl)
