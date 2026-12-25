import json,struct,io,numpy as np
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
    def __init__(s,p):
        b=open(p,'rb').read(); assert b[:4]==b'glTF'
        n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); o=20+n
        m=struct.unpack('<I',b[o:o+4])[0]; s.b=b[o+8:o+8+m]; s._im={}
    def acc(s,i):
        a=s.j['accessors'][i]; bv=s.j['bufferViews'][a['bufferView']]; dt=np.dtype(CT[a['componentType']]); nc=NC[a['type']]
        o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',dt.itemsize*nc)
        if st==dt.itemsize*nc: r=np.frombuffer(s.b,dt,a['count']*nc,o).reshape(-1,nc)
        else: r=np.stack([np.frombuffer(s.b,dt,nc,o+k*st) for k in range(a['count'])])
        if a.get('normalized') and dt.kind in 'iu': r=np.maximum(r/np.iinfo(dt).max,-1)
        return r
    def img(s,ti):
        if ti not in s._im:
            im=s.j['images'][s.j['textures'][ti]['source']]; bv=s.j['bufferViews'][im['bufferView']]; o=bv.get('byteOffset',0)
            s._im[ti]=Image.open(io.BytesIO(s.b[o:o+bv['byteLength']])); s._im[ti].load()
        return s._im[ti]
    def walk(s):
        J=s.j; out=[]
        def loc(n):
            if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T
            M=np.eye(4); 
            if 'rotation' in n:
                x,y,z,w=n['rotation']; M[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
            if 'scale' in n: M[:3,:3]=M[:3,:3]*np.array(n['scale'])
            if 'translation' in n: M[:3,3]=n['translation']
            return M
        def rec(i,P,path):
            n=J['nodes'][i]; M=P@loc(n); pa=path+[n.get('name','')]
            if 'mesh' in n: out.append((n.get('name',''),pa,M,J['meshes'][n['mesh']]))
            for c in n.get('children',[]): rec(c,M,pa)
        for r in J['scenes'][J.get('scene',0)]['nodes']: rec(r,np.eye(4),[])
        return out
    def prims(s):
        for nm,pa,M,me in s.walk():
            for p in me['primitives']:
                A=p['attributes']; P=s.acc(A['POSITION'])@M[:3,:3].T+M[:3,3]; N=s.acc(A['NORMAL'])@np.linalg.inv(M[:3,:3]) ; N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
                U=s.acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(P),2)); I=s.acc(p['indices']).ravel().astype(np.int64) if 'indices' in p else np.arange(len(P))
                yield nm,pa,P,N,U,I,p.get('material')
