"""v217: 信号の位相（青になる組）を交差点の向きでそろえ直す。
signals.py の「主道路と 45° 以内なら ph0」の規則は、斜めに交わる交差点で交わる向き同士を同じ組にしたり、
同じ道の向かい合う進入路を別の組にしたりしていた（v216 の大供など）。
1) 交差点ごとに、交わる（40° を超えて向きが違う）進入路が同じ組になる数がいちばん少ない分け方を選ぶ（signals.json）
2) 車線（traffic.json）・路線バス（bus_routes.json・bus.json）・路面電車（routes.json）は、停止位置の向きに
   いちばん近い進入路の組に、横断歩道（peds.json）は渡る向きに平行な進入路の組にそろえる。
   向きで決めきれない物（次に近い進入路と差が小さい）は変えない。
使い方: python3 tools/pipeline/fix_signal_phases.py [data のフォルダ]   （signals.py などで作り直した後に実行）
"""
import json,math,itertools,sys,base64,zlib
import numpy as np
D=(sys.argv[1] if len(sys.argv)>1 else 'data').rstrip('/')+'/'
t=json.load(open(D+'traffic.json'))
_b=zlib.decompress(base64.b64decode(open(D+t['pts']['file']).read())); _N=t['pts']['n']; _a=np.frombuffer(_b,dtype=np.uint8)
A=np.zeros((_N,3),dtype=np.int64)
for _c in range(3):
    _o=_c*4*_N; A[:,_c]=_a[_o:_o+_N].astype(np.int64)|(_a[_o+_N:_o+2*_N].astype(np.int64)<<8)|(_a[_o+2*_N:_o+3*_N].astype(np.int64)<<16)|(_a[_o+3*_N:_o+4*_N].astype(np.int64)<<24)
A=A.astype(np.int32).astype(np.int64)
def lane_pts(e):
    seg=A[e['o']:e['o']+e['m']].cumsum(axis=0)/100.0
    return seg[:,[0,2]]
def heading_at(P,s):
    # direction of the polyline just before arc s
    acc=0; best=None
    for i in range(1,len(P)):
        d=P[i]-P[i-1]; L=float(np.hypot(*d))
        if L<1e-6: continue
        best=d/L
        if acc+L>=s-1: return best
        acc+=L
    return best
def ang(dx,dz): return math.degrees(math.atan2(dz,dx))%180
def adiff(a,b):
    d=abs(a-b)%180; return min(d,180-d)
sig=json.load(open(D+'signals.json'))
G={}
for i,s in enumerate(sig): G.setdefault(s['g'],[]).append(i)
def cluster(angs):
    # two axes: try each angle as seed for axis A, axis B = farthest; assign by nearest
    best=None
    for a0 in angs:
        far=max(angs,key=lambda x:adiff(x,a0))
        if adiff(far,a0)<45: continue
        lab=[0 if adiff(x,a0)<=adiff(x,far) else 1 for x in angs]
        spread=max([adiff(x,a0) for x,l in zip(angs,lab) if l==0]+[adiff(x,far) for x,l in zip(angs,lab) if l==1])
        if best is None or spread<best[0]: best=(spread,a0,far,lab)
    return best
res={}
for g,ix in sorted(G.items()):
    angs=[ang(sig[i]['dx'],sig[i]['dz']) for i in ix]; phs=[sig[i]['ph'] for i in ix]
    c=cluster(angs)
    if c is None: res[g]=dict(kind='oneaxis',ix=ix,angs=angs,phs=phs); continue
    spread,a0,a1,lab=c
    # consistent if phase identical within each axis and different across axes
    ph0=set(p for p,l in zip(phs,lab) if l==0); ph1=set(p for p,l in zip(phs,lab) if l==1)
    ok = len(ph0)==1 and len(ph1)==1 and ph0!=ph1
    res[g]=dict(kind='ok' if ok else 'bad',ix=ix,angs=[round(x) for x in angs],phs=phs,lab=lab,spread=round(spread),axes=(round(a0),round(a1)))

# ---- 1) 位相の分け方
CROSS=40; PAR=20
def cost(angs,phs):
    c=0.0
    for i,j in itertools.combinations(range(len(angs)),2):
        d=adiff(angs[i],angs[j])
        if phs[i]==phs[j] and d>CROSS: c+=1
        if phs[i]!=phs[j] and d<PAR: c+=0.3
    if len(set(phs))<2 and len(phs)>1 and max(adiff(a,b) for a in angs for b in angs)>CROSS: c+=0  # already counted
    return c
newph={}
report=[]
for g,ix in sorted(G.items()):
    angs=[ang(sig[i]['dx'],sig[i]['dz']) for i in ix]; phs=[sig[i]['ph'] for i in ix]
    c0=cost(angs,phs)
    if c0==0: continue
    best=None
    for combo in itertools.product((0,1),repeat=len(ix)):
        if len(set(combo))<2: continue
        c=cost(angs,combo)
        # tie-break: fewest changes from current
        ch=sum(a!=b for a,b in zip(combo,phs))
        key=(c,ch)
        if best is None or key<best[0]: best=(key,combo)
    (c1,ch),combo=best
    if c1<c0:
        newph[g]=dict(zip(ix,combo))
        report.append((g,len(ix),[round(a) for a in angs],phs,list(combo),c0,c1))

# ---- 2) 車線・バス・電車・横断歩道
def appr_ph(i): 
    g=sig[i]['g']; return newph.get(g,{}).get(i,sig[i]['ph'])
def match(g,h):
    ds=sorted(((sig[i]['dx']*h[0]+sig[i]['dz']*h[1]),i) for i in G[g])
    dot,best=ds[-1]
    # 2 番目に近い進入路と位相が違い、差が小さい時は判断しない（弱い一致として扱う）
    if len(ds)>1 and appr_ph(ds[-2][1])!=appr_ph(best) and dot-ds[-2][0]<0.15: dot=min(dot,0.5)
    return best,dot
def path_heading(P,s):
    P=np.array([[p[0],p[2]] for p in P]); return heading_at(P,s)
stats={}
changes={'traffic':[],'bus_routes':[],'bus':[],'routes':[],'peds':[],'signals':[]}
def note(kind,g,old,new,ref,dot):
    st=stats.setdefault(kind,{'n':0,'mis_unchanged':0,'mis_changed':0,'weak':0})
    st['n']+=1
    if dot<0.7: st['weak']+=1
    if old!=new:
        if g in newph: st['mis_changed']+=1
        else: st['mis_unchanged']+=1
        changes[kind].append((ref,g,old,new,round(dot,2)))
for g,m in newph.items():
    for i,p in m.items():
        if sig[i]['ph']!=p: changes['signals'].append((i,g,sig[i]['ph'],p,1))
for li,l in enumerate(t['lanes']):
    s=l.get('sig')
    if not s or s['g'] not in G: continue
    h=heading_at(lane_pts(l),s['s'])
    i,dot=match(s['g'],h); note('traffic',s['g'],s['ph'],appr_ph(i),li,dot)
br=json.load(open(D+'bus_routes.json'))
for ri,r in enumerate(br['routes']):
    for si,s in enumerate(r['signals']):
        if s.get('g') is None or s['g'] not in G: continue
        h=path_heading(r['path'],s['s']); i,dot=match(s['g'],h); note('bus_routes',s['g'],s['ph'],appr_ph(i),(ri,si),dot)
bj=json.load(open(D+'bus.json'))
for si,s in enumerate(bj['signals']):
    if s['g'] not in G: continue
    h=path_heading(bj['path'],s['s']); i,dot=match(s['g'],h); note('bus',s['g'],s['ph'],appr_ph(i),si,dot)
rj=json.load(open(D+'routes.json'))
for k in ('higashi','higashi_r','seiki','seiki_r'):
    for si,s in enumerate(rj[k]['signals']):
        if s.get('g') is None or s['g'] not in G: continue
        h=path_heading(rj[k]['track'],s['stop']); i,dot=match(s['g'],h); note('routes',s['g'],s['ph'],appr_ph(i),(k,si),dot)
pj=json.load(open(D+'peds.json'))
for ei,e in enumerate(pj['edges']):
    g=e[5]
    if g<0 or g not in G: continue
    q=e[8]; dx=q[-2]-q[0]; dz=q[-1]-q[1]
    a=ang(dx,dz); ds=sorted((adiff(ang(sig[i]['dx'],sig[i]['dz']),a),i) for i in G[g]); d0,i=ds[0]
    sc=1-d0/90
    if any(appr_ph(j)!=appr_ph(i) and dj-d0<15 for dj,j in ds[1:]): sc=min(sc,0.5)
    note('peds',g,e[6],appr_ph(i),ei,sc)

# ---- 書き出し
c=json.loads(json.dumps(changes,default=lambda o: o.item() if hasattr(o,'item') else str(o)))
def load(f):
    raw=open(D+f,encoding='utf-8').read(); j=json.loads(raw)
    nl=raw.endswith('\n'); assert json.dumps(j,ensure_ascii=False,separators=(',',':'))+('\n' if nl else '')==raw, f
    return j,nl
def save(f,j,nl): open(D+f,'w',encoding='utf-8').write(json.dumps(j,ensure_ascii=False,separators=(',',':'))+('\n' if nl else ''))
S=lambda k: [x for x in c[k] if x[4]>=(0.7 if k=='peds' else 0.8)]
sg,nl=load('signals.json')
for i,g,o,n,_ in c['signals']: assert sg[i]['ph']==o; sg[i]['ph']=n
save('signals.json',sg,nl)
t,nl=load('traffic.json')
for li,g,o,n,_ in S('traffic'): s=t['lanes'][li]['sig']; assert s['g']==g and s['ph']==o; s['ph']=n
save('traffic.json',t,nl)
b,nl=load('bus_routes.json')
for (ri,si),g,o,n,_ in S('bus_routes'): s=b['routes'][ri]['signals'][si]; assert s['g']==g and s['ph']==o; s['ph']=n
save('bus_routes.json',b,nl)
b,nl=load('bus.json')
for si,g,o,n,_ in S('bus'): s=b['signals'][si]; assert s['g']==g and s['ph']==o; s['ph']=n
save('bus.json',b,nl)
r,nl=load('routes.json')
for (k,si),g,o,n,_ in S('routes'): s=r[k]['signals'][si]; assert s['g']==g and s['ph']==o; s['ph']=n
save('routes.json',r,nl)
p,nl=load('peds.json')
for ei,g,o,n,_ in S('peds'): e=p['edges'][ei]; assert e[5]==g and e[6]==o; e[6]=n
save('peds.json',p,nl)
print({k:len(S(k)) for k in c if k!='signals'}, 'signals',len(c['signals']))
