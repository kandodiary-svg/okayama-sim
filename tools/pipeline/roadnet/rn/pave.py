"""roadpave.bin（張り直した路面の 1m 升）の読み書き。64m 四方ごとに int32 x0,z0 / int16 高さ 65×65（cm、行の差分）/ 升の印 512 バイト / int32 切った升の数 / uint16 升番号・uint8 入口・uint8 出口（升の縁を 0〜255 で 1 周）
python3 pave.py ND で数を出す"""
import zlib,os,numpy as np
A4=np.array([(0,0),(1,0),(1,1),(0,1)])
def load(ND):
    p=ND+"/roadpave.bin"; L=[]
    if not os.path.exists(p): return L
    b=zlib.decompress(open(p,"rb").read()); o=4
    for _ in range(int(np.frombuffer(b[:4],"<i4")[0])):
        x0,z0=np.frombuffer(b[o:o+8],"<i4"); H=np.cumsum(np.frombuffer(b[o+8:o+8+8450],"<i2").reshape(65,65).astype(int),1); m=np.unpackbits(np.frombuffer(b[o+8458:o+8970],np.uint8)).reshape(64,64).astype(bool); n=int(np.frombuffer(b[o+8970:o+8974],"<i4")[0]); c=np.frombuffer(b[o+8974:o+8974+4*n],np.uint8).reshape(-1,4); o+=8974+4*n; o+=o%4 and 4-o%4
        cut={int(q[0])+256*int(q[1]):(int(q[2]),int(q[3])) for q in c}; V=np.zeros((65,65),bool); r,k=np.nonzero(m)
        for a,b_ in A4: V[r+b_,k+a]=1
        L.append(dict(x0=int(x0),z0=int(z0),H=H.copy(),V=V,m=m.copy(),cut=cut))
    return L
def save(ND,L):
    out=[]
    for l in L:
        F=np.zeros((65,65),int)
        for q in range(65):
            w=np.nonzero(l["V"][q])[0]
            if len(w): f=np.maximum.accumulate(np.where(l["V"][q],np.arange(65),-1)); f[f<0]=w[0]; F[q]=l["H"][q][f]
        c=np.array([[k&255,k>>8,*v] for k,v in sorted(l["cut"].items())],np.uint8).reshape(-1,4); b=np.array([l["x0"],l["z0"]],"<i4").tobytes()+np.diff(F,axis=1,prepend=0).astype("<i2").tobytes()+np.packbits(l["m"].ravel()).tobytes()+np.array([len(c)],"<i4").tobytes()+c.tobytes(); out.append(b+b"\0"*(-len(b)%4))
    open(ND+"/roadpave.bin","wb").write(zlib.compress(np.array([len(out)],"<i4").tobytes()+b"".join(out),9))
def add(L,C,F,P):
    """升 C(n,2)・4 隅の高さ F(n,4)・切り口 P(n,2)（切らない升は 0,0）を足す。同じ升・近い高さがあれば入れない"""
    by={}
    for l in L: by.setdefault((l["x0"],l["z0"]),[]).append(l)
    n=0
    for (a,b),f,p in zip(C.tolist(),np.round(np.asarray(F)*100).astype(int),P):
        k=(a//64*64,b//64*64); i,j=a-k[0],b-k[1]; ll=by.setdefault(k,[]); ok=False
        if any(l["m"][j,i] and abs(l["H"][j,i]-f[0])<60 for l in ll): continue
        for l in ll:
            if l["m"][j,i]: continue
            if all(not l["V"][j+dz,i+dx] or abs(l["H"][j+dz,i+dx]-f[q])<=2 for q,(dx,dz) in enumerate(A4)): ok=True; break
        if not ok: l=dict(x0=k[0],z0=k[1],H=np.zeros((65,65),int),V=np.zeros((65,65),bool),m=np.zeros((64,64),bool),cut={}); ll.append(l); L.append(l)
        for q,(dx,dz) in enumerate(A4):
            if not l["V"][j+dz,i+dx]: l["H"][j+dz,i+dx]=f[q]; l["V"][j+dz,i+dx]=1
        l["m"][j,i]=1; n+=1
        if p[0]!=p[1]: l["cut"][j*64+i]=tuple(int(t) for t in np.round(np.asarray(p)*64).astype(int)%256)
    return n
def polys(l):
    for j,i in np.argwhere(l["m"]).tolist():
        c=np.array([[l["x0"]+i+dx,l["H"][j+dz,i+dx]/100,l["z0"]+j+dz] for dx,dz in A4],float); q=l["cut"].get(j*64+i)
        if q is None: yield c; continue
        at=lambda t:c[int(t)%4]+(c[(int(t)+1)%4]-c[int(t)%4])*(t-int(t)); p,e=q[0]/64,q[1]/64
        if e<=p: e+=4
        yield np.array([at(p)]+[c[t%4] for t in range(int(p)+1,int(np.ceil(e)))]+[at(e)])
def tris(L):
    T=[]
    for l in L:
        for c in polys(l):
            for k in range(1,len(c)-1): T.append(c[[0,k,k+1]])
    return np.array(T).reshape(-1,3,3)
if __name__=="__main__":
    import sys; L=load(sys.argv[1]); print("四方",len(L),"升",sum(int(l["m"].sum()) for l in L),"切った升",sum(len(l["cut"]) for l in L),"三角形",len(tris(L)),"KB",os.path.getsize(sys.argv[1]+"/roadpave.bin")//1024)
