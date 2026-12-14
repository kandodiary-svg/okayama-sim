"""v218: 2 つの組（現示）ではどう分けても交わる向きが同時に青になる交差点（主に 5 叉路）を、3 つ以上の組に分ける。
fix_signal_phases.py（v217）の後に実行する。
1) 交差点ごとに、交わる（40° を超えて向きが違う）進入路が同じ組にならない、いちばん少ない組の数（3 → 4）で分ける。
   同じ道の向かい合う進入路（20° 未満）はなるべく同じ組にする。0 番は今の 0 番の進入路がいちばん多い組。
   各組の青の秒数を scene.json の isects[g].phs に書く（1 周 120 秒、各組のあとに黄 3 秒・全赤 2 秒、最低 22 秒）。
2) その交差点の車線（traffic.json）・路線バス（bus_routes.json・bus.json）・路面電車（routes.json）は停止位置の向きに
   いちばん近い進入路の組に、横断歩道（peds.json）は渡る向きにいちばん平行な組にそろえる（3 つ以上の組では
   今の 0/1 は当てにならないので、近さに関係なく全部そろえ直す）。
使い方: python3 tools/pipeline/fix_signal_multiphase.py [data のフォルダ]
"""
import json,math,itertools,sys,base64,zlib
import numpy as np
D=(sys.argv[1] if len(sys.argv)>1 else 'data').rstrip('/')+'/'
CYCLE,Y_T,AR,MIN_G=120,3,2,22
CROSS,PAR=40,20
def ang(dx,dz): return math.degrees(math.atan2(dz,dx))%180
def adiff(a,b):
    d=abs(a-b)%180; return min(d,180-d)
def load(f,sep=(',',':')):
    raw=open(D+f,encoding='utf-8').read(); j=json.loads(raw)
    nl=raw.endswith('\n'); assert json.dumps(j,ensure_ascii=False,separators=sep)+('\n' if nl else '')==raw, f
    return j,nl
def save(f,j,nl,sep=(',',':')): open(D+f,'w',encoding='utf-8').write(json.dumps(j,ensure_ascii=False,separators=sep)+('\n' if nl else ''))

sig,nl_sig=load('signals.json')
scene,nl_sc=load('scene.json',(', ',': '))
G={}
for i,s in enumerate(sig): G.setdefault(s['g'],[]).append(i)
def costs(angs,phs):
    cr=pa=0
    for i,j in itertools.combinations(range(len(angs)),2):
        d=adiff(angs[i],angs[j])
        if phs[i]==phs[j] and d>CROSS: cr+=1
        if phs[i]!=phs[j] and d<PAR: pa+=1
    return cr,pa

# ---- 1) 組の分け方と青の秒数
plan={}
for g,ix in sorted(G.items()):
    angs=[ang(sig[i]['dx'],sig[i]['dz']) for i in ix]; cur=[sig[i]['ph'] for i in ix]
    if costs(angs,cur)[0]==0: continue
    best=None
    for n in (3,4):
        if n>len(ix): break
        for combo in itertools.product(range(n),repeat=len(ix)):
            if len(set(combo))<n or combo[0]!=0: continue
            key=costs(angs,combo)
            if best is None or key<best[1]: best=(n,key,combo)
        if best[1][0]==0: break
    if best is None: continue
    n,(cr,pa),combo=best
    if cr>=costs(angs,cur)[0]: continue
    groups=sorted(set(combo),key=lambda c:(-sum(1 for k,p in zip(combo,cur) if k==c and p==0),-combo.count(c),c))
    rel={c:k for k,c in enumerate(groups)}; ph=[rel[c] for c in combo]
    size=[ph.count(k) for k in range(n)]
    tot=CYCLE-(Y_T+AR)*n; extra=tot-MIN_G*n
    greens=[MIN_G+extra*s//sum(size) for s in size]; greens[0]+=tot-sum(greens)
    plan[g]=dict(ph=dict(zip(ix,ph)),greens=greens,before=costs(angs,cur)[0],after=cr)
for g,p in plan.items():
    for i,v in p['ph'].items(): sig[i]['ph']=v
    scene['isects'][g]['phs']=p['greens']
MP={g for g,I in enumerate(scene['isects']) if I and I.get('phs')}   # 3 つ以上の組の交差点（今回と前回の分）

# ---- 2) 車線・バス・電車・横断歩道
t,nl_t=load('traffic.json')
_b=zlib.decompress(base64.b64decode(open(D+t['pts']['file']).read())); _N=t['pts']['n']; _a=np.frombuffer(_b,dtype=np.uint8)
A=np.zeros((_N,3),dtype=np.int64)
for _c in range(3):
    _o=_c*4*_N; A[:,_c]=_a[_o:_o+_N].astype(np.int64)|(_a[_o+_N:_o+2*_N].astype(np.int64)<<8)|(_a[_o+2*_N:_o+3*_N].astype(np.int64)<<16)|(_a[_o+3*_N:_o+4*_N].astype(np.int64)<<24)
A=A.astype(np.int32).astype(np.int64)
def heading_at(P,s):
    acc=0; best=None
    for i in range(1,len(P)):
        d=P[i]-P[i-1]; L=float(np.hypot(*d))
        if L<1e-6: continue
        best=d/L
        if acc+L>=s-1: return best
        acc+=L
    return best
def match(g,h):
    dot,i=max(((sig[i]['dx']*h[0]+sig[i]['dz']*h[1]),i) for i in G[g])
    if dot<0.5:   # その向きの進入路が無い（信号灯の無い進入）: 同じ道筋（逆向き）の進入路の組にそろえる
        ad,j=max((abs(sig[j]['dx']*h[0]+sig[j]['dz']*h[1]),j) for j in G[g])
        if ad>=0.8: return sig[j]['ph'],ad
    return sig[i]['ph'],dot
cnt={}; weak=[]
def setp(kind,obj,key,g,h,ref):
    p,dot=match(g,h); cnt.setdefault(kind,[0,0]); cnt[kind][0]+=1
    if dot<0.7: weak.append((kind,ref,g,round(float(dot),2)))
    if obj[key]!=p: obj[key]=p; cnt[kind][1]+=1
for li,l in enumerate(t['lanes']):
    s=l.get('sig')
    if not s or s['g'] not in MP: continue
    P=(A[l['o']:l['o']+l['m']].cumsum(axis=0)/100.0)[:,[0,2]]
    setp('traffic',s,'ph',s['g'],heading_at(P,s['s']),li)
path=lambda P: np.array([[p[0],p[2]] for p in P])
br,nl_br=load('bus_routes.json')
for ri,r in enumerate(br['routes']):
    for si,s in enumerate(r['signals']):
        if s.get('g') in MP: setp('bus_routes',s,'ph',s['g'],heading_at(path(r['path']),s['s']),(r.get('id',ri),si))
bj,nl_bj=load('bus.json')
for si,s in enumerate(bj['signals']):
    if s['g'] in MP: setp('bus',s,'ph',s['g'],heading_at(path(bj['path']),s['s']),si)
rj,nl_rj=load('routes.json')
for k in ('higashi','higashi_r','seiki','seiki_r'):
    for si,s in enumerate(rj[k]['signals']):
        if s.get('g') in MP: setp('routes',s,'ph',s['g'],heading_at(path(rj[k]['track']),s['stop']),(k,si))
pj,nl_pj=load('peds.json')
for ei,e in enumerate(pj['edges']):
    g=e[5]
    if g not in MP: continue
    q=e[8]; a=ang(q[-2]-q[0],q[-1]-q[1])
    # 渡る向きにいちばん平行な進入路の組（その組でいちばん交わる進入路との角度が小さい組を優先）
    best=min(((max(adiff(ang(sig[j]['dx'],sig[j]['dz']),a) for j in G[g] if sig[j]['ph']==p),
               min(adiff(ang(sig[j]['dx'],sig[j]['dz']),a) for j in G[g] if sig[j]['ph']==p)),p)
             for p in sorted({sig[j]['ph'] for j in G[g]}))
    (worst,near),p=best; cnt.setdefault('peds',[0,0]); cnt['peds'][0]+=1
    if worst>CROSS: weak.append(('peds',ei,g,round(worst)))
    if e[6]!=p: e[6]=p; cnt['peds'][1]+=1

save('signals.json',sig,nl_sig); save('scene.json',scene,nl_sc,(', ',': '))
save('traffic.json',t,nl_t); save('bus_routes.json',br,nl_br); save('bus.json',bj,nl_bj); save('routes.json',rj,nl_rj); save('peds.json',pj,nl_pj)
print('intersections now 3+ phases:',len(plan),'(total',len(MP),')', {g:(p['greens'],p['before'],p['after']) for g,p in plan.items()})
print('consumers [checked, changed]:',cnt)
print('weak matches:',len(weak)); [print(' ',w) for w in weak]
