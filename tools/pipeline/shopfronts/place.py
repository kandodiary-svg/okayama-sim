import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import sys, json, pickle, re, math, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pois import load as loadp
from shapely.geometry import Point, LineString, Polygon
from shapely.strtree import STRtree
F=pickle.load(open(os.path.join(SFD,'facades2.pkl'),'rb'))
FL=[LineString([f['p0'],f['p1']]) for f in F]; FT=STRtree(FL)
P=loadp()
import overture
if os.path.exists(os.path.join(SFD,'places.json')): P=P+overture.load(P)
UPPER_OVT={('amenity','bar'),('amenity','nightclub'),('office','company'),('shop','beauty'),('amenity','doctors'),('amenity','prep_school'),('amenity','townhall'),('leisure','fitness_centre'),('amenity','dentist')}
# malls
MP=[]
for e in json.load(open(os.path.join(SFD,'malls.json')))['elements']:
    if e['type']!='way' or e['tags'].get('shop') not in('mall','department_store'): continue
    pts=[((p['lon']-133.91968)*91545,(34.66551-p['lat'])*110540) for p in e['geometry']]
    MP.append((Polygon(pts).buffer(1.0),'w'+str(e['id']),e['tags'].get('name')))
EX=json.load(open(os.path.join(REPO,'data/signs.json')))
VAR=str.maketrans('證會國髙﨑邊邉澤濱齋齊廣瀨眞櫻','証会国高崎辺辺沢浜斎斎広瀬真桜')
def norm(s): return re.sub(r'[\s・\-ー_.,!！&＆]','',s).lower().translate(VAR)
def samen(a,b): return a==b or (len(a)>=3 and len(b)>=3 and (a in b or b in a))
def near1(a,b):
    """v144: 同じ長さで 1 文字だけ違う（OSM と Overture の誤字・読み違い。例 遠藤医院／清藤医院）"""
    return len(a)==len(b)>=3 and sum(x!=y for x,y in zip(a,b))==1
def level(t):
    for k in ('level','addr:floor'):
        v=t.get(k)
        if v:
            m=re.match(r'-?\d+',v.split(';')[0])
            if m:
                n=int(m.group()); return n if k=='level' else n-1
    return 0
stats={'mall':0,'dup':0,'nof':0,'ok':0}
# 同じ名前が 30m 以内に 2 つ（点と建物など）→ 1 つ
P.sort(key=lambda p:(p['way'], -len(p['tags'])))
keep=[]
from style import display as _disp
for p in P: p['_dn']=norm(_disp(p)[0]['tx'])
for p in P:
    nn=norm(p['name'])
    if any(((samen(norm(q['name']),nn) or (len(p['_dn'])>=2 and q['_dn']==p['_dn'])) and math.hypot(q['x']-p['x'],q['z']-p['z'])<30 or (near1(norm(q['name']),nn) and math.hypot(q['x']-p['x'],q['z']-p['z'])<10) or (min(len(p['_dn']),len(q['_dn']))>=2 and (p['_dn'] in q['_dn'] or q['_dn'] in p['_dn']) and math.hypot(q['x']-p['x'],q['z']-p['z'])<15)) for q in keep): stats['samename']=stats.get('samename',0)+1; continue
    keep.append(p)
P=keep
# unblock.py --ban: この店をこの壁に付けると前を建物にふさがれる → その壁は使わない
_BP=os.path.join(SFD,'banned.json')
import collections as _co; BAN=_co.defaultdict(list)
if os.path.exists(_BP):
    for i,x,z in json.load(open(_BP)): BAN[i].append(Point(x,z))
A=[]
for p in P:
    if 1380<p['x']<1545 and -20<p['z']<120: stats['skipname']=stats.get('skipname',0)+1; continue   # 岡山城の城内（天守・櫓に店の看板は付けない）
    if re.match(r'^(唯心山|慈眼堂|観射亭|延養亭|流店|廉池軒|鶴鳴館|沢の池|花葉の池)$',p['name']): stats['skipname']=stats.get('skipname',0)+1; continue   # 後楽園の中の山・堂・亭（看板は無い）
    if re.search(r'(駐車場|駐輪場|置き場|ちびっこ広場|児童遊園|^.{0,12}公園$|ゴミ|ごみ)',p['name']) or re.match(r'^(岡山県)?岡山市[^ 　]*?([町区]|丁目|\d+([-－]\d+)*)$',p['name']): stats['skipname']=stats.get('skipname',0)+1; continue   # v142: 駐車場・広場・住所そのもの（看板ではない）
    if re.match(r'ももちゃり',p['name']): stats['skipname']=stats.get('skipname',0)+1; continue   # 貸し自転車の置き場（建物の看板ではない）
    pt=Point(p['x'],p['z'])
    inm=[m for m in MP if m[0].contains(pt) and m[1]!=p['id']]
    if inm and p['cat'][1] not in('mall','department_store'): stats['mall']+=1; continue
    nn=norm(p['tags'].get('brand') or p['name'])
    if any((norm(s['text']) in nn or nn in norm(s['text'])) and math.hypot(s['c'][0]-p['x'],s['c'][2]-p['z'])<40 for s in EX if len(norm(s['text']))>=2):
        stats['dup']+=1; continue
    lv=level(p['tags'])
    if p.get('src')=='ovt' and p['cat'] in UPPER_OVT: lv=1
    if lv>0 and re.search(r'(神社|寺)$',p['name']): stats['skipname']=stats.get('skipname',0)+1; continue   # 上の階の袖看板にしない
    best=None
    for k in FT.query(pt.buffer(22)):
        f=F[k]; 
        if not f['road'] or f['clr']<2.2 or abs(f['y0']-f['g'])>1.2: continue
        d=FL[k].distance(pt)
        if d>22: continue
        if any(FL[k].distance(b)<0.6 for b in BAN.get(p['id'],())): continue
        tpar=FL[k].project(pt); q=FL[k].interpolate(tpar)
        n=np.array(f['n']); behind=(np.array([p['x']-q.x,p['z']-q.y])@n)<0.6
        sc=d+(0 if behind else 7)+(-1.5 if f['road'][1] in('primary','secondary','tertiary','trunk','pedestrian','living_street','unclassified') else 0)+(3 if f['len']<3 else 0)
        if best is None or sc<best[0]: best=(sc,k,tpar,d,behind)
    if not best: stats['nof']+=1; continue
    stats['ok']+=1
    A.append(dict(p=p,f=best[1],t=best[2],d=best[3],behind=best[4],lv=lv))
print(stats)
pickle.dump(A,open(os.path.join(SFD,'assign.pkl'),'wb'))
import collections
c=collections.Counter(a['f'] for a in A); print('facades used',len(c),'max per facade',c.most_common(5))
print('upper',sum(1 for a in A if a['lv']>=1))
