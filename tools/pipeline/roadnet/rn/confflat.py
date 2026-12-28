"""寄せの表（conform.bin）の、ある範囲のある高さの段を、同じ動きにそろえる: python3 confflat.py ND x0,x1,z0,z1 段の下限,上限 動き(m) [fix]"""
import sys,zlib,numpy as np
ND=sys.argv[1]; x0,x1,z0,z1=map(float,sys.argv[2].split(",")); a,b=map(float,sys.argv[3].split(",")); dl=float(sys.argv[4]); F=ND+"/conform.bin"; r=open(F,"rb").read(); raw=0
try: B=bytearray(zlib.decompress(r))
except zlib.error: B=bytearray(zlib.decompress(r,-15)); raw=1
n,m=np.frombuffer(B,"<i4",2); o=8; K=np.frombuffer(B,"<i4",n,o); o+=4*n; LV=np.frombuffer(B,"<i2",m,o); o+=2*m; DL=np.frombuffer(B,"<i2",m,o); o+=2*m; C=np.frombuffer(B,"u1",n,o); o+=n; W=np.frombuffer(B,"u1",m,o); O=np.r_[0,np.cumsum(C.astype(int))]
x=K%32768-16384; z=K//32768-16384; s=np.nonzero((x>=x0)&(x<=x1)&(z>=z0)&(z<=z1))[0]; e=np.concatenate([np.arange(O[i],O[i+1]) for i in s]); e=e[(LV[e]>=a*100)&(LV[e]<=b*100)]; print("段",len(e),"今の動き",np.percentile(DL[e]/100,[0,10,50,90,100]),"重み",W[e].min(),W[e].max(),"高さ",LV[e].min()/100,LV[e].max()/100)
if "fix" in sys.argv:
    DL[e]=int(round(dl*100)); W[e]=100
    if raw: c=zlib.compressobj(9,zlib.DEFLATED,-15); q=c.compress(bytes(B))+c.flush()
    else: q=zlib.compress(bytes(B),9)
    open(F,"wb").write(q)
