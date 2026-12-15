"""v224: data/bus_routes.json の信号の位置（s）を作り直す。
tools/work/bus/fill_y.js（v93）は車線の停止線を「車線の終わり − sig.s」で取っていたが、sig.s は車線の始まりからの距離
（Traffic も traffic.json もそう使う）。そのため路線バスの信号が、実際の停止線より 20〜200m 手前・別の交差点の位置に付き、
バス運転の「前方信号」の距離と、赤信号を越えた判定が、信号の無い所で出ていた（西大寺線 data/bus.json は bus_route.py で正しい）。
やり方は fill_y.js と同じ（経路を 1m ごとに見て、向き 0.85 以上・前後 0.6m 以内・横 6m 以内の停止線、15m 以内は 1 つ）で、停止線の位置だけ正す。
組（ph）は車線のもの（v217・v218 で信号灯とそろえたもの）。
使い方: python3 tools/pipeline/fix_bus_route_signals.py [data のフォルダ]
"""
import json,sys,base64,zlib
import numpy as np
D=(sys.argv[1] if len(sys.argv)>1 else 'data').rstrip('/')+'/'
raw=open(D+'bus_routes.json',encoding='utf-8').read(); br=json.loads(raw)
assert json.dumps(br,ensure_ascii=False,separators=(',',':'))==raw.rstrip('\n')
t=json.load(open(D+'traffic.json',encoding='utf-8'))
_b=zlib.decompress(base64.b64decode(open(D+t['pts']['file']).read())); _N=t['pts']['n']; _a=np.frombuffer(_b,dtype=np.uint8)
A=np.zeros((_N,3),dtype=np.int64)
for _c in range(3):
    _o=_c*4*_N; A[:,_c]=_a[_o:_o+_N].astype(np.int64)|(_a[_o+_N:_o+2*_N].astype(np.int64)<<8)|(_a[_o+2*_N:_o+3*_N].astype(np.int64)<<16)|(_a[_o+3*_N:_o+4*_N].astype(np.int64)<<24)
A=A.astype(np.int32).astype(np.int64)
def at(P,C,s):
    k=int(np.clip(np.searchsorted(C,s,side='right')-1,0,len(P)-2))
    L=C[k+1]-C[k]
    while L<1e-9 and k>0: k-=1; L=C[k+1]-C[k]
    f=0 if L<1e-9 else (s-C[k])/L; d=(P[k+1]-P[k])/(L if L>1e-9 else 1)
    return P[k]+(P[k+1]-P[k])*max(0,min(1,f)), d
def arcs(P): return np.concatenate([[0],np.cumsum(np.hypot(*np.diff(P,axis=0).T))])
GS=30; grid={}
for l in t['lanes']:
    s=l.get('sig')
    if not s: continue
    P=(A[l['o']:l['o']+l['m']].cumsum(axis=0)/100.0)[:,[0,2]]
    if len(P)<2: continue
    C=arcs(P); p,d=at(P,C,min(max(0.0,s['s']),C[-1]))
    q=(p[0],p[1],d[0],d[1],s['g'],s['ph'])
    grid.setdefault((int(p[0]//GS),int(p[1]//GS)),[]).append(q)
tot=0; moved=[]
for r in br['routes']:
    P=np.array([[q[0],q[2]] for q in r['path']]); C=arcs(P); sig=[]; last=-99
    s=2.0
    while s<C[-1]-2:
        p,tg=at(P,C,s); k0,k1=int(p[0]//GS),int(p[1]//GS)
        for i in (k0-1,k0,k0+1):
            for j in (k1-1,k1,k1+1):
                for (x,z,tx,tz,g,ph) in grid.get((i,j),()):
                    if tx*tg[0]+tz*tg[1]<0.85: continue
                    dx,dz=x-p[0],z-p[1]; along=dx*tg[0]+dz*tg[1]; lat=abs(dx*tg[1]-dz*tg[0])
                    if abs(along)<0.6 and lat<6 and s-last>15: sig.append(dict(s=round(s,1),g=g,ph=ph)); last=s
        s+=1.0
    moved.append((r['key'],len(r['signals']),len(sig))); tot+=len(sig); r['signals']=sig
open(D+'bus_routes.json','w',encoding='utf-8').write(json.dumps(br,ensure_ascii=False,separators=(',',':')))
print('signals',tot); [print(' ',m) for m in moved]
