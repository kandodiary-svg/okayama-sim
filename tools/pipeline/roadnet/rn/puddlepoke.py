"""埋めた地面が、前は見えていた舗装の上に出る所を探し、下げる量（cm）を節点ごとに出す: python3 puddlepoke.py 前SHOWN.npz 前g(.g の頭) 後g(.g の頭) OUT.npz"""
import json,numpy as np,sys; sys.path[:0]=["/tmp/w/rv/w"]; from hit import S
F,GA,GB,O=sys.argv[1:5]; j=json.load(open(GB+'.json')); nx,nz,x0,z0=j["nx"],j["nz"],j["x0"],j["z0"]; A=np.fromfile(GA+'.g','<i2').reshape(nz,nx)/100.; B=np.fromfile(GB+'.g','<i2').reshape(nz,nx)/100.; d=B-A; up=d>.005
k=up[:-1,:-1]|up[:-1,1:]|up[1:,:-1]|up[1:,1:]; a,b=np.nonzero(k); o=np.arange(8)*.5+.25; ox,oz=[q.ravel() for q in np.meshgrid(o,o)]
def gr(G):
    u=np.tile(ox/4,len(a)); v=np.tile(oz/4,len(a)); r=lambda q:np.repeat(q,64); g0,g1,g2,g3=[r(G[a+i,b+l]) for i,l in((0,0),(0,1),(1,0),(1,1))]
    return np.where(u+v<=1,g0+(g1-g0)*u+(g2-g0)*v,g3+(g2-g3)*(1-u)+(g1-g3)*(1-v))
P=np.c_[(x0+4*b[:,None]+ox).ravel(),(z0+4*a[:,None]+oz).ravel()]; ga,gb=gr(A),gr(B); s=S(F); T=np.full(len(P),99.)
for i in range(0,len(P),300000):
    qi,ti,y=s.q(P[i:i+300000]); qi=qi+i; ok=(s.m[ti]<=3)&(y>ga[qi]-.02)&(y<gb[qi]+.01); np.minimum.at(T,qi[ok],y[ok])
ex=T<90; r=np.repeat(np.arange(len(a)),64)[ex]; h=(gb-T)[ex]; low=np.zeros((nz,nx))
for i in(0,1):
    for l in(0,1): aa,bb=a[r]+i,b[r]+l; np.maximum.at(low,(aa,bb),np.where(up[aa,bb],h*100+6,0))
np.savez(O,low=np.ceil(low).astype(int)); print("前は見えていた舗装が隠れる m2",ex.sum()*.25,"5cm 超",(h>.05).sum()*.25,"30cm 超",(h>.3).sum()*.25,"下げる節点",(low>0).sum(),[tuple(P[ex][i].round().tolist()) for i in np.argsort(-h)[:200:25]])
