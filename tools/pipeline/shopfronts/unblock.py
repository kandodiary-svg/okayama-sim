# gen.py の後に実行する最後の確認: 看板のすぐ前（表通り側）に建物の壁がある看板は外す。
# （壁そのものは assign.py で前をふさがれた面を除いてあるので、ここで残るのはごくわずか）SFW/shopfronts.json を上書き。
import os, sys, json, numpy as np
SFD=os.environ.get('SFW','/tmp/sf')
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from block import blocked
P=os.path.join(SFD,'shopfronts.json'); J=json.load(open(P)); out=[]; dr=[]
for it in J['items']:
    D=np.array([it['nx'],0,it['nz']]); D/=np.linalg.norm(D)
    if blocked(it['x'],it['z'],it['y'],D): dr.append((it['k'],it.get('tx') or it.get('e',[{}])[0].get('tx'),it['x'],it['z'],it.get('id')))
    else: out.append(it)
BP=os.path.join(SFD,'banned.json'); ban=json.load(open(BP)) if os.path.exists(BP) else []
ban+=[[d[4],d[2],d[3]] for d in dr if d[4]]
if '--ban' in sys.argv: json.dump(ban,open(BP,'w')); print('banned (poi, wall) pairs',len(ban),'-> rerun place.py, gen.py, unblock.py')
J['items']=out; json.dump(J,open(P,'w'),ensure_ascii=False,separators=(',',':'))
print('blocked signs dropped',len(dr)); [print(' ',d) for d in dr]
