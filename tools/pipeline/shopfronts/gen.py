import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import sys, json, pickle, math, re, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from style import style, em, H
def storev(p,ex):
    k,v=p['cat']
    if ex['noren']: return 'jp'
    if k=='amenity' and v in('bar','nightclub','karaoke_box'): return 'bar'
    if k=='amenity' and v in('restaurant','cafe','fast_food','ice_cream','food_court') or (k=='shop' and v in('bakery','confectionery','coffee','tea','deli','pastry','chocolate','seafood','butcher','greengrocer')): return 'food'
    if k=='shop' and v in('convenience','supermarket','chemist','variety_store','books','stationery','electronics','mobile_phone','alcohol','doityourself','hardware','games','video_games','anime','toys','department_store','mall'): return 'conv'
    if k=='amenity' and v=='pharmacy': return 'conv'
    if k=='shop' and v in('hairdresser','beauty','nails','massage','cosmetics'): return 'hair'
    if k=='shop': return 'retail'
    return 'office'
F=pickle.load(open(os.path.join(SFD,'facades2.pkl'),'rb')); A=pickle.load(open(os.path.join(SFD,'assign.pkl'),'rb'))
INST={'kindergarten','school','college','university','library','townhall','courthouse','community_centre','social_facility','museum','gallery','arts_centre','theatre','hospital','place_of_worship','events_venue','conference_centre','exhibition_centre','prep_school','music_school','language_school','driving_school','training'}
OFF={'office','craft'}
from collections import defaultdict
byf=defaultdict(list)
for a in A: byf[a['f']].append(a)
out=[]; stats=defaultdict(int)
def r2(v): return round(float(v),2)
for fi,L in byf.items():
    f=F[fi]; p0=np.array(f['p0']); p1=np.array(f['p1']); n=np.array(f['n']); Lf=f['len']; u=(p1-p0)/Lf
    wallH=f['y1']-max(f['y0'],f['g'])
    ground=[]; upper=[]; letters=[]; roofn=[]
    for a in L:
        p=a['p']; k,v=p['cat']
        d,ex=style(p); a['d']=d; a['ex']=ex
        if a['lv']>=1: upper.append(a); continue
        if k=='building':
            if wallH>9: roofn.append(a)
            continue
        if (k=='amenity' and v in INST) or (k=='tourism' and v in('museum','gallery')): letters.append(a); continue
        if k in OFF and not (p['way'] and len(L)==1): upper.append(a); continue
        if k=='tourism' and v in('hotel','hostel','motel','guest_house') and wallH>12: letters.append(a); continue
        ground.append(a)
    # ground fascia packing
    ground.sort(key=lambda a:a['t'])
    avail=Lf-0.5
    def want(a):
        d=a['d']; e=em(d['tx']); fh=0.42 if not d.get('sb') else 0.34
        return max(2.4, min(9.5, e*fh+0.9))
    W=[want(a) for a in ground]
    while ground and sum(W)+0.3*(len(W)-1)>avail:
        # shrink to min 2.2 then drop lowest priority (latest) to upper
        if all(w<=2.21 for w in W) or avail<2.2:
            # move one to upper (prefer non-food)
            j=max(range(len(ground)),key=lambda j:(ground[j]['p']['cat'][1] not in('restaurant','cafe','pub','fast_food','bar','convenience'),j))
            upper.append(ground.pop(j)); W.pop(j); continue
        W=[max(2.2,w*0.9) for w in W]
    if ground:
        # expand: if few shops, widen fascia toward frontage share
        share=(avail-0.3*(len(W)-1))/len(W)
        W=[max(w,min(share,10.0)) if len(W)<=3 else w for w in W]
        C=[min(max(a['t']-f['t0'] if 't0' in f else a['t'],0),Lf) for a in ground]
        C=[a['t'] for a in ground]
        # sweep
        lo=0.25
        for i in range(len(C)):
            C[i]=max(C[i],lo+W[i]/2); lo=C[i]+W[i]/2+0.3
        hi=Lf-0.25
        for i in range(len(C)-1,-1,-1):
            C[i]=min(C[i],hi-W[i]/2); hi=C[i]-W[i]/2-0.3
        for a,c,w in zip(ground,C,W):
            d=a['d']; ex=a['ex']; pos=p0+u*c
            fy=3.05 if wallH>4.2 else max(2.3,wallH-0.55)
            it=dict(k='f',x=r2(pos[0]),z=r2(pos[1]),nx=r2(n[0]),nz=r2(n[1]),b=r2(max(f['y0'],f['g'])),y=fy,w=r2(w),h=0.72,tx=d['tx'],sb=d.get('sb',''),bg=d['bg'],fg=d['fg'],fs=d['fs'],gl=d.get('gl',1))
            if d.get('st'): it['st']=d['st']
            if d.get('wood'): it['wd']=1
            if d.get('neon'): it['ne']=1
            if ex['awn'] and fy>2.9: it['aw']=ex['awn']
            if ex['noren']: it['nr']=['#1d2a4a','#f2ede2','#5a1a1a','#1a1a1a'][H(a['p']['id']+'n')%4]
            if ex['lant']: it['ln']=ex['lant']
            it['sv']=storev(a['p'],ex)
            it['id']=a['p']['id']; out.append(it); stats['fascia']+=1
    for a in letters:
        d=a['d']
        e=em(d['tx']); lh=0.55 if wallH>8 else 0.4; w=min(e*lh*1.05+0.2, Lf-0.6, 16)
        hw=max(w,1.5)/2+0.3; tpar=min(max(a['t'],hw),Lf-hw) if Lf>2*hw else Lf/2; pos=p0+u*tpar   # 文字が壁の端からはみ出さない
        y=min(4.2, wallH-0.8) if a['p']['cat'][0]!='tourism' else max(4.2,wallH-2.2)
        if a['p']['cat'][0]=='tourism':
            # hotel: vertical letters near the top corner
            vh=min(1.15*len(d['tx'])*1.0+0.6, wallH*0.55, 14); y=wallH-vh/2-1.0; tpar=min(Lf-1.2,max(1.2,a['t']))
            pos=p0+u*tpar
            it=dict(k='v',x=r2(pos[0]),z=r2(pos[1]),nx=r2(n[0]),nz=r2(n[1]),b=r2(max(f['y0'],f['g'])),y=r2(y),w=1.3,h=r2(vh),tx=d['tx'],bg=d['bg'],fg=d['fg'],fs=d['fs'],gl=1,id=a['p']['id'])
        else:
            it=dict(k='l',x=r2(pos[0]),z=r2(pos[1]),nx=r2(n[0]),nz=r2(n[1]),b=r2(max(f['y0'],f['g'])),y=r2(y),w=r2(max(w,1.5)),h=lh,tx=d['tx'],fg='#2b2b2b' if H(a['p']['id'])%2 else '#5a4632',fs='m' if H(a['p']['id'])%3==0 else 'g',gl=0,id=a['p']['id'])
        out.append(it); stats['letters']+=1
    for a in roofn[:1]:   # ビル名: 壁の上の方に切り文字
        d=a['d']; e=em(d['tx']); lh=min(1.1,max(0.55,wallH*0.035)); w=min(e*lh*1.02+0.2, Lf-1.0)
        if w<1.5: continue
        pos=p0+u*(Lf/2)
        out.append(dict(k='l',x=r2(pos[0]),z=r2(pos[1]),nx=r2(n[0]),nz=r2(n[1]),b=r2(max(f['y0'],f['g'])),y=r2(min(wallH,45)-lh/2-0.9),w=r2(w),h=r2(lh),tx=d['tx'],fg='#c9ced2' if H(a['p']['id'])%2 else '#3a3a3a',fs='g',gl=0,id=a['p']['id']))
        stats['bldg_names']+=1
    if upper:
        # tenant stack(s): blade near facade end closest to members' mean
        maxn=max(1,int((min(wallH,30)-4.2)/0.82))
        tm=np.mean([a['t'] for a in upper]); end=0.7 if tm<Lf/2 else Lf-0.7
        groups=[upper[i:i+maxn] for i in range(0,len(upper),maxn)]
        for gi,g in enumerate(groups[:2]):
            e2=end+(gi*1.6 if end<Lf/2 else -gi*1.6)
            pos=p0+u*e2
            ents=[dict(tx=a['d']['tx'],bg=a['d']['bg'],fg=a['d']['fg'],fs=a['d']['fs']) for a in sorted(g,key=lambda a:-a['lv'])]
            out.append(dict(_fi=int(fi),_t=float(e2),k='t',x=r2(pos[0]),z=r2(pos[1]),nx=r2(n[0]),nz=r2(n[1]),ux=r2(u[0]),uz=r2(u[1]),b=r2(max(f['y0'],f['g'])),y=3.9,w=1.25,h=0.72,e=ents,id=','.join(a['p']['id'] for a in g)))
            stats['tenant_entries']+=len(g); stats['stacks']+=1
        for g in groups[2:]: stats['dropped']+=len(g)
# 袖看板が隣の建物の壁・ほかの袖看板に刺さらないよう、壁に沿って動かす（だめなら外す）
from shapely.geometry import LineString as _LS
from shapely.strtree import STRtree as _ST
_FL=[_LS([f['p0'],f['p1']]) for f in F]; _FT=_ST(_FL)
_placed=[]
def _blade_ok(x,z,nx,nz,w,own):
    seg=_LS([(x+nx*0.15,z+nz*0.15),(x+nx*(0.4+w),z+nz*(0.4+w))])
    for k in _FT.query(seg.buffer(0.25)):
        if k!=own and _FL[k].distance(seg)<0.25: return False
    for (px,pz) in _placed:
        if math.hypot(px-x,pz-z)<1.3: return False
    return True
keep=[]
for it in out:
    if it['k']!='t': keep.append(it); continue
    ok=False
    Lf=F[it['_fi']]['len']
    for sh in [0,0.5,-0.5,1.0,-1.0,1.5,-1.5,2.0,-2.0,3.0,-3.0]:
        if not(0.45<=it['_t']+sh<=Lf-0.45): continue
        x=it['x']+it['ux']*sh; z=it['z']+it['uz']*sh
        if _blade_ok(x,z,it['nx'],it['nz'],it['w'],it['_fi']): it['x']=r2(x); it['z']=r2(z); ok=True; break
    if ok: _placed.append((it['x'],it['z'])); keep.append(it)
    else: stats['blade_dropped']+=len(it['e'])
out=keep
for it in out:
    it.pop('_fi',None); it.pop('_t',None)
# 別の面に置いた看板どうしが重なる時は、後の方を袖看板にする
FA=[it for it in out if it['k']=='f']
for i,a in enumerate(FA):
    for b in FA[i+1:]:
        if b['k']!='f' or abs(a['x']-b['x'])>12 or abs(a['z']-b['z'])>12: continue
        na=np.array([a['nx'],a['nz']]); nb=np.array([b['nx'],b['nz']]); v=np.array([b['x']-a['x'],b['z']-a['z']])
        if (na@nb>0.9 and abs(v@na)<1.5 and abs(v@np.array([-na[1],na[0]]))<(a['w']+b['w'])/2-0.05) or (na@nb<0.3 and np.linalg.norm(v)<1.0):
            e=dict(tx=b['tx'],bg=b['bg'],fg=b['fg'],fs=b['fs'])
            for k in list(b.keys()):
                if k not in('x','z','nx','nz','b','id'): del b[k]
            b.update(k='t',ux=r2(-b['nz']),uz=r2(b['nx']),y=3.9,w=1.25,h=0.72,e=[e]); stats['overlap_to_blade']+=1
print(dict(stats), len(out))
json.dump(dict(src='© OpenStreetMap contributors (ODbL) ・ Overture Maps Foundation Places (CDLA Permissive 2.0) — 店名・位置。色・書体は一般的な表現で推定（ロゴは描かない）',items=out),open(os.path.join(SFD,'shopfronts.json'),'w'),ensure_ascii=False,separators=(',',':'))
