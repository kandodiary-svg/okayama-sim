"""1m の面を、決めた円の中だけ外す: python3 fitcut.py ND x,z,r ..."""
import sys,zlib,numpy as np; F=sys.argv[1]+"/road_dem.bin"; C=[tuple(map(float,v.split(","))) for v in sys.argv[2:]]; b=zlib.decompress(open(F,"rb").read()); n=int(np.frombuffer(b[:4],"<i4")[0]); o=4; out=[b[:4]]; k=0
for l in range(n):
    h=[int(v) for v in np.frombuffer(b[o:o+20],"<i4")]; m=h[2]*h[3]; e=o+20+2*m+(m+7)//8; raw=b[o:e]; o=e
    if h[4]==1:
        V=np.unpackbits(np.frombuffer(raw[20+2*m:],"u1"))[:m].reshape(h[3],h[2]).copy(); X=h[0]+np.arange(h[2]); Z=(h[1]+np.arange(h[3]))[:,None]
        for x,z,r in C: q=(np.hypot(X-x,Z-z)<r)&(V>0); k+=int(q.sum()); V[q]=0
        raw=raw[:20+2*m]+np.packbits(V.ravel()).tobytes()
    out.append(raw)
open(F,"wb").write(zlib.compress(b"".join(out),9)); print("外した角",k)
