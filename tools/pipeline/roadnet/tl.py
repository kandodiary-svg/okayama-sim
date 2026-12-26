import json,zlib,base64,numpy as np,os,math
R=os.environ.get("REPO","/home/claude/old_wt"); DATA=os.environ.get("TDATA",R+"/data")
def load(data=None):
    data=data or DATA
    T=json.load(open(data+"/traffic.json")); raw=zlib.decompress(base64.b64decode(open(data+"/"+T["pts"]["file"]).read().strip()))
    b=np.frombuffer(raw,np.uint8); N=T["pts"]["n"]; A=np.zeros((N,3),np.int64)
    for c in range(3):
        o=c*4*N; A[:,c]=(b[o:o+N].astype(np.uint32)|(b[o+N:o+2*N].astype(np.uint32)<<8)|(b[o+2*N:o+3*N].astype(np.uint32)<<16)|(b[o+3*N:o+4*N].astype(np.uint32)<<24)).view(np.int32)
    for L in (T["lanes"],T["conns"]):
        for e in L:
            o,m=e["o"],e["m"]; e["p"]=np.cumsum(A[o:o+m],axis=0)/100.0
    return T
_tri=None
def tris():
    global _tri
    if _tri is None:
        d="/home/claude/tl/"; v=np.fromfile(d+"tri.f32",np.float32).reshape(-1,3,3); m=np.fromfile(d+"tri.mat",np.uint8); c=np.fromfile(d+"tri.col",np.uint8).reshape(-1,3)
        _tri=(v,m,c,json.load(open(d+"tri.json")))
    return _tri
