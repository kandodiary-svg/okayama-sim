import ctypes,numpy as np,sys; sys.path.insert(0,"/home/claude/tl"); import tl
_H=ctypes.CDLL("/home/claude/tl/rn/ty.so"); _dp=ctypes.POINTER(ctypes.c_double); _b=False
def ys(x,z):
    global _b
    if not _b:
        v,m,c,_=tl.tris(); _H.build(ctypes.c_long(len(v)),v.ctypes.data_as(ctypes.c_void_p),m.ctypes.data_as(ctypes.c_void_p)); _b=True
    x=np.ascontiguousarray(x,np.float64);z=np.ascontiguousarray(z,np.float64);o=np.empty((len(x),8)); _H.q(len(x),x.ctypes.data_as(_dp),z.ctypes.data_as(_dp),o.ctypes.data_as(_dp)); return o
_ip=ctypes.POINTER(ctypes.c_int)
def refs(old,edge_key,x,z,k,hx,hz,r=14.0):
    """old: tl.load() の結果。edge_key: {(fr,to): 番号}"""
    P=[];K=[];Hd=[]
    for l in old["lanes"]+old["conns"]:
        p=l["p"]; g=np.gradient(p[:,[0,2]],axis=0) if len(p)>1 else np.zeros((1,2)); g=g/(np.hypot(*g.T)[:,None]+1e-9); P.append(p);Hd.append(g)
        q=edge_key.get((l.get("fr"),l.get("to")),edge_key.get((l.get("to"),l.get("fr")),-2)) if "fr" in l else -2; K.append(np.full(len(p),q,np.int32))
    P=np.concatenate(P).astype(np.float32);K=np.concatenate(K);Hd=np.concatenate(Hd).astype(np.float32); f=lambda a:np.ascontiguousarray(a,np.float64).ctypes.data_as(_dp); o=np.empty(len(x)); ox=np.empty(len(x)); oz=np.empty(len(x)); k=np.ascontiguousarray(k,np.int32)
    x,z,hx,hz=[np.ascontiguousarray(a,np.float64) for a in(x,z,hx,hz)]
    _H.refy(ctypes.c_long(len(P)),P.ctypes.data_as(ctypes.c_void_p),K.ctypes.data_as(ctypes.c_void_p),Hd.ctypes.data_as(ctypes.c_void_p),ctypes.c_long(len(x)),f(x),f(z),k.ctypes.data_as(ctypes.c_void_p),f(hx),f(hz),ctypes.c_double(r),o.ctypes.data_as(_dp),ox.ctypes.data_as(_dp),oz.ctypes.data_as(_dp)); return o,ox,oz

def near_(m,q):
    d=np.where(np.isnan(m),1e9,np.abs(m-q[:,None])); j=d.argmin(1); r=np.arange(len(q)); return m[r,j],d[r,j]
def follow(ref,rx,rz,x,z):
    """今までの車線の高さ ref（点 rx,rz）に、路面の三角形の高さの差（新しい点 − 元の点）を足す。画面で持ち上げ・ならしをしている所でも画面の高さになる"""
    g=~np.isnan(ref); a,da=near_(ys(np.where(g,rx,0),np.where(g,rz,0)),np.where(g,ref,0)); b,db=near_(ys(x,z),np.where(g&(da<1.2),a,np.where(g,ref,0))); dl=b-a
    ok=g&(da<1.2)&(np.abs(dl)<0.12+0.12*np.hypot(rx-x,rz-z)); return np.where(ok,ref+np.where(ok,dl,0),ref)
