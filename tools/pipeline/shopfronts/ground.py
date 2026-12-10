import os
SFD=os.environ.get('SFW','/tmp/sf')
"""壁の前 1.5m の地面の高さ。
  python3 ground.py prep  -> $SFW/gpts.json（リポジトリの一番上に __gpts.json として置き、ブラウザで ground_sample.js を実行して結果を $SFW/gh.txt へ）
  python3 ground.py merge -> facades2.pkl に g（地面の高さ）を足す"""
import sys, json, pickle, base64, numpy as np
F=pickle.load(open(os.path.join(SFD,'facades2.pkl'),'rb'))
if sys.argv[1]=='prep':
    pts=[]
    for f in F:
        m=(np.array(f['p0'])+np.array(f['p1']))/2+np.array(f['n'])*1.5; pts.append([round(m[0],1),round(m[1],1),round(min(f['y0'],12)+1.5,1)])
    json.dump(pts,open(os.path.join(SFD,'gpts.json'),'w'))
else:
    a=np.frombuffer(base64.b64decode(open(os.path.join(SFD,'gh.txt')).read().strip()),np.float32)
    assert len(a)==len(F)
    for f,g in zip(F,a): f['g']=float(g)
    pickle.dump(F,open(os.path.join(SFD,'facades2.pkl'),'wb'))
