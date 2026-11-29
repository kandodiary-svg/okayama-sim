import json,base64,zlib,numpy as np,sys
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../data/')
S=json.load(open(R+'scene.json'))
def raw(fn):
    b=open(R+fn,'rb').read()
    if fn.endswith('.bin'): return zlib.decompress(b)
    return zlib.decompress(base64.b64decode(b))
_c={}
def fbuf(key):
    if key not in _c: _c[key]=raw(S['files'][key]['file'])
    return _c[key]
def chunk_tris(c):
    b=fbuf(c['file']); q=np.frombuffer(b,dtype=np.int16,count=c['count']*3,offset=c['pos']).reshape(-1,3).astype(np.float64)
    return q*c['scale']+np.array(c['origin'])
def traffic():
    d=json.load(open(R+'traffic.json')); b=np.frombuffer(raw(d['pts']['file']),dtype=np.uint8); N=d['pts']['n']
    A=np.zeros((N,3))
    for c in range(3):
        o=c*4*N; v=(b[o:o+N].astype(np.int64)|(b[o+N:o+2*N].astype(np.int64)<<8)|(b[o+2*N:o+3*N].astype(np.int64)<<16)|(b[o+3*N:o+4*N].astype(np.int64)<<24))
        v=v.astype(np.int32).astype(np.float64); A[:,c]=v
    for L in (d['lanes'],d['conns']):
        for e in L:
            A[e['o']:e['o']+e['m']]=np.cumsum(A[e['o']:e['o']+e['m']],axis=0)
    d['PTS']=A/100; return d
