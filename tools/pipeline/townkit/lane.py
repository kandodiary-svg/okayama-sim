"""描いている車道（data/geo_road@* のアスファルト）のうち、車の地図（data/geo_drive の区分 1）に入っていない所＝細い路地と道の端を 1m の升で書き出す。
→ data/tk/lane.bin.z（上の行との XOR を 1 ビットずつ詰めて deflate）。街の物（TownKit）がここに掛からないようにする。
使い方: python3 tools/pipeline/townkit/lane.py [0.5m の升の控え]"""
import json,zlib,base64,numpy as np,sys
from multiprocessing import Pool
import os
ROOT=os.path.dirname(os.path.abspath(__file__))+'/../../../';R=ROOT+'data/';s=json.load(open(R+'scene.json'))
X0,Z0,ST=-4048.0,-4692.0,0.5;NX,NZ=22720,18256
C=[c for c in s['chunks'] if c['file'].startswith('road@')]
def work(fk):
    raw=zlib.decompress(base64.b64decode(open(R+s['files'][fk]['file'],'rb').read().strip()))
    out={}
    for c in C:
        if c['file']!=fk or c['mat'] not in('asphalt','paving','lane','alley','island'):continue
        n=c['count'];q=np.frombuffer(raw,np.int16,n*3,c['pos']).reshape(-1,3).astype(np.float64)*c['scale']+np.array(c['origin'])
        t=q.reshape(-1,3,3);N=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);L=np.linalg.norm(N,axis=1);t=t[(np.abs(N[:,1])>0.5*L)&(L>1e-4)]
        cells=out.setdefault(c['mat'],[])
        for T in t:
            x=(T[:,0]-X0)/ST-.5;z=(T[:,2]-Z0)/ST-.5
            i0,i1=int(np.ceil(x.min())),int(np.floor(x.max()));j0,j1=int(np.ceil(z.min())),int(np.floor(z.max()))
            if i1<i0 or j1<j0 or i0<0 or j0<0 or i1>=NX or j1>=NZ:continue
            I,J=np.meshgrid(np.arange(i0,i1+1),np.arange(j0,j1+1));ok=np.ones(I.shape,bool);D=[]
            for a in range(3):
                b=(a+1)%3;D.append((x[b]-x[a])*(J-z[a])-(z[b]-z[a])*(I-x[a]))
            D=np.array(D);ok=(D>=-1e-6).all(0)|(D<=1e-6).all(0)
            cells.append((J[ok]*NX+I[ok]).astype(np.int64))
    return {k:np.unique(np.concatenate(v)) for k,v in out.items() if v}
if __name__=='__main__':
    pre=len(sys.argv)>1 and os.path.exists(sys.argv[1])  # 0.5m の控えがあれば塗り直さない
    G=np.fromfile(sys.argv[1],np.uint8) if pre else np.zeros(NX*NZ,np.uint8);fks=[] if pre else[f for f in s['files'] if f.startswith('road@')]
    with Pool() as p:
        for o in p.imap_unordered(work,fks):
            for k,v in o.items(): G[v]|={'asphalt':1,'paving':2,'island':4}[k]
    if len(sys.argv)>1 and not pre: G.tofile(sys.argv[1])
    sys.path.insert(0,ROOT+'tools/pipeline');import geo_io;geo_io.OUT=ROOT+'data'
    m=s['drive'];raw=geo_io.read_legacy('drive');n=m['nx']*m['nz'];K=np.frombuffer(raw[n*2:n*3],np.uint8).reshape(m['nz'],m['nx'])==1
    Q=(G.reshape(NZ,NX)&1).reshape(NZ//2,2,NX//2,2).sum((1,3));N=K.copy()
    for d in(1,-1): N|=np.roll(K,d,0)|np.roll(K,d,1)
    up=lambda A:np.repeat(np.repeat(A,2,0),2,1)
    M=((Q>=3)|((Q>=2)&~up(N)))&~up(K)   # 車の地図の道のすぐ脇（縁石ぞい）は 3/4 以上、離れた路地は半分以上が路面なら入れる
    Y=M.astype(np.uint8);Z=Y.copy();Z[1:]^=Y[:-1];b=zlib.compress(np.packbits(Z,axis=1).tobytes(),9)
    open(R+'tk/lane.bin.z','wb').write(b);print('路地などの面 %d m2, %d bytes'%(M.sum(),len(b)))
